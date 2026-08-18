#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Loader de ingesta (XBRL parseado -> Postgres)
============================================================================
Une las piezas: catálogo compartido + parser del spike + esquema Postgres.

Flujo:
  1. sembrar_conceptos()  -> puebla la tabla `concepto` desde catalogo_zkb.json
  2. detectar_arquetipo() -> tiene_bloque_bancario / presentacion_resultado
  3. resolver_primitivos()-> tag directo (procedencia 'reportado')
  4. resolver_subtotales()-> reportado si hay tag; si no, derivado ('reconstruido')
  5. poblar()             -> upsert empresa + reporte + hechos (idempotente)

Los INDICADORES no se guardan: se calculan al leer, desde estos hechos.

El parseo del XBRL se reutiliza del spike (separación parse/carga), así este
loader se puede testear con una lista de hechos ya parseada.

Uso:
  PYTHONPATH=../../packages/catalogo python3 loader.py muestra/archivo.zip \
      --dsn "postgresql://user:pass@localhost:5432/zkb"

Dependencias: psycopg2-binary, lxml
============================================================================
"""
import argparse
import os
import re
from decimal import Decimal, InvalidOperation

import psycopg2
from psycopg2.extras import execute_values

from catalogo import catalogo  # fuente única

# ----------------------------------------------------------------------------
# Utilidades
# ----------------------------------------------------------------------------
def digito_verificador(rut: int) -> str:
    """DV chileno (módulo 11)."""
    s, m = 0, 2
    for d in reversed(str(rut)):
        s += int(d) * m
        m = 2 if m == 7 else m + 1
    r = 11 - (s % 11)
    return {11: "0", 10: "K"}.get(r, str(r))


# Nombres y sectores por RUT: fuente única en packages/catalogo/empresas.py
from empresas import NOMBRES_EMPRESAS, SECTORES_EMPRESAS


def _num(v):
    try:
        return Decimal(str(v).strip())
    except (InvalidOperation, AttributeError):
        return None


def _fecha(v):
    """Coerce '' / None a None; devuelve la fecha ISO en otro caso."""
    v = (v or "").strip() if isinstance(v, str) else v
    return v or None


def _no_dim(f) -> bool:
    return str(f.get("dimensional")).lower() in ("no", "false")


def principal(facts):
    """No dimensional, con el período de cierre más reciente. Entre facts con el
    mismo fin (típico en reportes interinos: acumulado del año vs trimestre
    suelto), preferir el ACUMULADO (inicio más temprano = ventana YTD), para que
    lo guardado sea siempre year-to-date y se pueda de-acumular al leer."""
    cand = [f for f in facts if _no_dim(f)] or facts
    fin_max = max((f.get("fin") or "") for f in cand)
    con_fin = [f for f in cand if (f.get("fin") or "") == fin_max]
    return min(con_fin, key=lambda f: (f.get("inicio") or "9999-99-99"))


def por_qname(facts):
    d = {}
    for f in facts:
        d.setdefault(f["qname"], []).append(f)
    return d


# ----------------------------------------------------------------------------
# Arquetipo
# ----------------------------------------------------------------------------
def detectar_arquetipo(qnames_presentes):
    banco = "cl-hb:TotalActivosServiciosBancarios" in qnames_presentes
    presentacion = "funcion" if "ifrs-full:GrossProfit" in qnames_presentes else "naturaleza"
    return banco, presentacion


# ----------------------------------------------------------------------------
# Resolución de primitivos y subtotales
# ----------------------------------------------------------------------------
def resolver_primitivos(pq):
    res = {}
    for prim in catalogo["primitivos"]:
        for q in prim["qnames"]:
            if q in pq:
                f = principal(pq[q])
                res[prim["clave"]] = {
                    "valor": _num(f["valor"]),
                    "qname": q,
                    "periodo_tipo": prim["periodo"],
                    "fin": f.get("fin"),
                    "inicio": f.get("inicio"),
                }
                break
    return res


def resolver_subtotales(pq, primitivos):
    """Preferir reportado; derivar como fallback (punto fijo). Guarda procedencia."""
    valores = {k: v["valor"] for k, v in primitivos.items() if v["valor"] is not None}
    resueltos = {}  # clave -> dict(valor, procedencia, qname)

    # 1) reportados (tag directo)
    for st in catalogo["subtotales"]:
        for q in st["qnames"]:
            if q in pq:
                val = _num(principal(pq[q])["valor"])
                resueltos[st["clave"]] = {"valor": val, "procedencia": "reportado", "qname": q}
                valores[st["clave"]] = val
                break

    # 2) derivados (fallback), por punto fijo
    cambio = True
    while cambio:
        cambio = False
        for st in catalogo["subtotales"]:
            if st["clave"] in resueltos or not st.get("derivacion"):
                continue
            if st["requiere"] and all(d in valores for d in st["requiere"]):
                try:
                    val = eval(st["derivacion"], {"__builtins__": {}}, valores)  # fórmula propia, confiable
                except Exception:
                    continue
                resueltos[st["clave"]] = {"valor": val, "procedencia": "reconstruido", "qname": None}
                valores[st["clave"]] = val
                cambio = True
    return resueltos


# ----------------------------------------------------------------------------
# Siembra del catálogo de conceptos
# ----------------------------------------------------------------------------
def sembrar_conceptos(conn):
    filas = []
    for c in catalogo["primitivos"]:
        filas.append((c["clave"], c["nombre"], "primitivo", c.get("estado"), c.get("periodo"), None, None))
    for c in catalogo["subtotales"]:
        filas.append((c["clave"], c["nombre"], "subtotal", c.get("estado"), c.get("periodo"), None, None))
    for c in catalogo["indicadores"]:
        filas.append((c["clave"], c["nombre"], "indicador", None, None, c.get("familia"), c.get("dependencia")))
    with conn.cursor() as cur:
        execute_values(cur, """
            INSERT INTO concepto (clave, nombre, categoria, estado, periodo_tipo, familia, dependencia)
            VALUES %s
            ON CONFLICT (clave) DO UPDATE SET
                nombre = EXCLUDED.nombre, categoria = EXCLUDED.categoria,
                estado = EXCLUDED.estado, periodo_tipo = EXCLUDED.periodo_tipo,
                familia = EXCLUDED.familia, dependencia = EXCLUDED.dependencia
        """, filas)
    conn.commit()


# ----------------------------------------------------------------------------
# Poblar (idempotente): empresa + reporte + hechos
# ----------------------------------------------------------------------------
def poblar(conn, facts, meta, incluir_crudos=True):
    pq = por_qname(facts)
    qnames = set(pq)
    banco, presentacion = detectar_arquetipo(qnames)

    primitivos = resolver_primitivos(pq)
    subtotales = resolver_subtotales(pq, primitivos)

    with conn.cursor() as cur:
        # upsert empresa (flags de arquetipo detectados)
        cur.execute("""
            INSERT INTO empresa (rut, dv, razon_social, sector, tiene_bloque_bancario, presentacion_resultado)
            VALUES (%s,%s,%s,%s,%s,%s)
            ON CONFLICT (rut) DO UPDATE SET
                razon_social = EXCLUDED.razon_social,
                sector = COALESCE(EXCLUDED.sector, empresa.sector),
                tiene_bloque_bancario = EXCLUDED.tiene_bloque_bancario,
                presentacion_resultado = EXCLUDED.presentacion_resultado
            RETURNING id
        """, (meta["rut"], meta["dv"], meta["razon_social"], meta.get("sector"), banco, presentacion))
        empresa_id = cur.fetchone()[0]

        # reporte idempotente: borrar el existente para (empresa, cierre, periodicidad) y reinsertar
        cur.execute("""
            DELETE FROM reporte
            WHERE empresa_id=%s AND fecha_cierre=%s AND periodicidad=%s
        """, (empresa_id, meta["fecha_cierre"], meta["periodicidad"]))
        cur.execute("""
            INSERT INTO reporte (empresa_id, fecha_cierre, anio, trimestre, periodicidad, archivo_fuente)
            VALUES (%s,%s,%s,%s,%s,%s) RETURNING id
        """, (empresa_id, meta["fecha_cierre"], meta["anio"], meta["trimestre"],
              meta["periodicidad"], meta.get("archivo_fuente")))
        reporte_id = cur.fetchone()[0]

        # hechos: primitivos (reportado) + subtotales (reportado/reconstruido)
        filas = []
        for clave, p in primitivos.items():
            if p["valor"] is None:
                continue
            filas.append((reporte_id, clave, p["valor"], "CLP", "reportado", p["qname"],
                          p["periodo_tipo"], _fecha(p.get("inicio")), _fecha(p.get("fin")) or meta["fecha_cierre"]))
        subdef = {s["clave"]: s for s in catalogo["subtotales"]}
        for clave, s in subtotales.items():
            if s["valor"] is None:
                continue
            filas.append((reporte_id, clave, s["valor"], "CLP", s["procedencia"], s["qname"],
                          subdef[clave]["periodo"], None, meta["fecha_cierre"]))
        execute_values(cur, """
            INSERT INTO hecho (reporte_id, concepto, valor, moneda, procedencia,
                               qname_origen, periodo_tipo, fecha_inicio, fecha_fin)
            VALUES %s
        """, filas)

        # staging crudo opcional (alimenta el método por frecuencia)
        if incluir_crudos:
            crudos = [(reporte_id, f["qname"], f.get("valor"), f.get("context_ref"),
                       f.get("unit_ref"), _no_dim(f) is False, _fecha(f.get("fin"))) for f in facts]
            execute_values(cur, """
                INSERT INTO hecho_crudo (reporte_id, qname, valor, context_ref, unit_ref, dimensional, fecha_fin)
                VALUES %s
            """, crudos)

    conn.commit()
    return {
        "empresa_id": empresa_id, "reporte_id": reporte_id,
        "arquetipo": {"tiene_bloque_bancario": banco, "presentacion_resultado": presentacion},
        "primitivos": len(primitivos), "subtotales": len(subtotales),
    }


# ----------------------------------------------------------------------------
# Parseo (reutiliza el spike) + extracción de metadatos
# ----------------------------------------------------------------------------
def parsear_xbrl(ruta):
    from lxml import etree
    import spike_cmf_xbrl as spike
    datos = spike.cargar_instancia(ruta)
    root = etree.fromstring(datos, parser=etree.XMLParser(recover=True, huge_tree=True))
    contextos = spike.parsear_contextos(root)
    return spike.extraer_hechos(root, contextos)


def extraer_meta(ruta, facts):
    base = os.path.basename(ruta)
    m = re.search(r"(\d{7,9})_(\d{4})(\d{2})", base)
    rut = int(m.group(1)) if m else 0
    # fecha de cierre = instant no dimensional más reciente
    instantes = [f["fin"] for f in facts
                 if f.get("tipo_periodo") == "instant" and _no_dim(f) and f.get("fin")]
    fecha_cierre = max(instantes) if instantes else None
    anio = int(fecha_cierre[:4]) if fecha_cierre else None
    mes = int(fecha_cierre[5:7]) if fecha_cierre else 12
    trimestre = (mes + 2) // 3
    # periodicidad: span de la principal duration (Revenue)
    dur = [f for f in facts if f["qname"] == "ifrs-full:Revenue" and _no_dim(f) and f.get("inicio")]
    periodicidad = "anual"
    if dur:
        d = principal(dur)
        from datetime import date
        ini = date.fromisoformat(d["inicio"]); fin = date.fromisoformat(d["fin"])
        periodicidad = "anual" if (fin - ini).days > 300 else "trimestral"
    return {
        "rut": rut, "dv": digito_verificador(rut),
        "razon_social": NOMBRES_EMPRESAS.get(rut, f"RUT {rut}"),
        "sector": SECTORES_EMPRESAS.get(rut),
        "fecha_cierre": fecha_cierre, "anio": anio, "trimestre": trimestre,
        "periodicidad": periodicidad, "archivo_fuente": base,
    }


def main():
    ap = argparse.ArgumentParser(description="Loader de ingesta ZKB")
    ap.add_argument("archivo", help="ruta al .zip / .xbrl")
    ap.add_argument("--dsn", required=True, help="DSN de Postgres")
    ap.add_argument("--sin-crudos", action="store_true")
    args = ap.parse_args()

    facts = parsear_xbrl(args.archivo)
    meta = extraer_meta(args.archivo, facts)
    conn = psycopg2.connect(args.dsn)
    try:
        sembrar_conceptos(conn)
        r = poblar(conn, facts, meta, incluir_crudos=not args.sin_crudos)
        print(f"OK  empresa={r['empresa_id']} reporte={r['reporte_id']}  "
              f"arquetipo={r['arquetipo']}  primitivos={r['primitivos']} subtotales={r['subtotales']}")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
