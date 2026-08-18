#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Spike Sprint 0: parseo de un XBRL de la CMF
============================================================================
Objetivo del spike: probar que el dato FLUYE antes de construir nada.
Toma un documento de instancia XBRL (uno solo, bajado a mano del portal
"Consulta de Estados Financieros bajo estándar IFRS" de la CMF), lo parsea,
extrae los hechos, y los cruza contra el catálogo canónico para responder
tres preguntas:

  1. ¿Cuántos de los primitivos del catálogo aparecen de verdad en el XBRL?
  2. ¿Con qué QName exacto los reporta esta empresa? (validar candidatos)
  3. ¿Qué QNames de alta frecuencia NO están mapeados aún? (la cola larga)

Salidas (en ./salida_spike/):
  - hechos_crudos.csv   : TODOS los hechos, con contexto, período y unidad
  - hechos_mapeados.csv : los que cruzan con el catálogo, ya en clave canónica
  - cobertura.txt       : resumen legible — encontrados, faltantes, sin mapear

Cómo conseguir el archivo de entrada:
  Portal CMF -> Consulta EEFF IFRS -> elige empresa (ej. una del IPSA),
  año y período -> descarga el XBRL (suele venir en .zip). Este script
  acepta el .zip directo o el .xbrl/.xml ya extraído.

Uso:
  python3 spike_cmf_xbrl.py ruta/al/archivo.zip
  python3 spike_cmf_xbrl.py ruta/al/archivo.xbrl --salida ./mi_salida

Dependencias: lxml  (pip install lxml)
============================================================================
"""

import argparse
import csv
import io
import os
import sys
import zipfile
from collections import Counter, defaultdict

from lxml import etree

# ----------------------------------------------------------------------------
# Catálogo (subconjunto: QName candidato -> clave canónica).
# Debe mantenerse alineado con catalogo_zkb.ts. Aquí va inline para que el
# spike sea autocontenido.
# ----------------------------------------------------------------------------
from catalogo import CATALOGO_QNAMES, CLAVES_ESPERADAS

XBRLI = "http://www.xbrl.org/2003/instance"
XBRLDI = "http://xbrl.org/2006/xbrldi"


# ----------------------------------------------------------------------------
# Carga del archivo (zip o xml/xbrl suelto)
# ----------------------------------------------------------------------------
def cargar_instancia(ruta):
    """Devuelve los bytes del documento de instancia XBRL."""
    if ruta.lower().endswith(".zip"):
        with zipfile.ZipFile(ruta) as z:
            candidatos = [n for n in z.namelist()
                          if n.lower().endswith((".xbrl", ".xml"))]
            if not candidatos:
                sys.exit("ERROR: el zip no contiene ningún .xbrl/.xml")
            # El documento de instancia suele ser el .xbrl, o el .xml más grande.
            candidatos.sort(key=lambda n: (not n.lower().endswith(".xbrl"),
                                           -z.getinfo(n).file_size))
            elegido = candidatos[0]
            print(f"  Instancia dentro del zip: {elegido}")
            return z.read(elegido)
    with open(ruta, "rb") as f:
        return f.read()


def prefijo_de(uri, nsmap_inv):
    """Convierte un namespace URI al prefijo legible (ej. 'ifrs-full')."""
    if uri in nsmap_inv:
        return nsmap_inv[uri]
    if uri and "ifrs" in uri:
        return "ifrs-full"
    return uri or ""


# ----------------------------------------------------------------------------
# Parseo de contextos: período (instant/duration) y si tiene dimensiones
# ----------------------------------------------------------------------------
def parsear_contextos(root):
    ctx = {}
    for c in root.findall(f"{{{XBRLI}}}context"):
        cid = c.get("id")
        period = c.find(f"{{{XBRLI}}}period")
        tipo, ini, fin = None, None, None
        if period is not None:
            inst = period.find(f"{{{XBRLI}}}instant")
            if inst is not None:
                tipo, fin = "instant", (inst.text or "").strip()
            else:
                s = period.find(f"{{{XBRLI}}}startDate")
                e = period.find(f"{{{XBRLI}}}endDate")
                tipo = "duration"
                ini = (s.text or "").strip() if s is not None else None
                fin = (e.text or "").strip() if e is not None else None
        # ¿Tiene miembros dimensionales (segmentos)? -> NO es el consolidado total
        tiene_dim = c.find(f".//{{{XBRLDI}}}explicitMember") is not None \
            or c.find(f".//{{{XBRLDI}}}typedMember") is not None
        ctx[cid] = {"tipo": tipo, "inicio": ini, "fin": fin, "dim": tiene_dim}
    return ctx


# ----------------------------------------------------------------------------
# Extracción de hechos
# ----------------------------------------------------------------------------
def extraer_hechos(root, contextos):
    nsmap_inv = {v: k for k, v in root.nsmap.items() if k}
    hechos = []
    for el in root.iter():
        cref = el.get("contextRef")
        if cref is None:
            continue  # no es un hecho (contexto, unidad, etc.)
        q = etree.QName(el)
        qname = f"{prefijo_de(q.namespace, nsmap_inv)}:{q.localname}"
        c = contextos.get(cref, {})
        hechos.append({
            "qname": qname,
            "valor": (el.text or "").strip(),
            "context_ref": cref,
            "unit_ref": el.get("unitRef") or "",
            "tipo_periodo": c.get("tipo") or "",
            "inicio": c.get("inicio") or "",
            "fin": c.get("fin") or "",
            "dimensional": "sí" if c.get("dim") else "no",
        })
    return hechos


def elegir_valor_principal(hechos_de_un_qname):
    """
    Heurística de spike: entre los hechos de un mismo qname, elige el
    consolidado total (sin dimensiones) con el período de cierre más reciente.
    En producción esto lo reemplaza el modelo de contextos + procedencia.
    """
    sin_dim = [h for h in hechos_de_un_qname if h["dimensional"] == "no"]
    candidatos = sin_dim or hechos_de_un_qname
    return max(candidatos, key=lambda h: (h["fin"] or ""))


# ----------------------------------------------------------------------------
# Main
# ----------------------------------------------------------------------------
def main():
    ap = argparse.ArgumentParser(description="Spike: parseo de XBRL CMF")
    ap.add_argument("archivo", help="ruta al .zip / .xbrl / .xml")
    ap.add_argument("--salida", default="./salida_spike", help="carpeta de salida")
    args = ap.parse_args()

    os.makedirs(args.salida, exist_ok=True)
    print(f"Leyendo {args.archivo} ...")
    datos = cargar_instancia(args.archivo)

    # recover=True: los XBRL reales a veces traen pequeñas imperfecciones
    parser = etree.XMLParser(recover=True, huge_tree=True)
    root = etree.fromstring(datos, parser=parser)

    contextos = parsear_contextos(root)
    hechos = extraer_hechos(root, contextos)
    print(f"  Contextos: {len(contextos)}  |  Hechos: {len(hechos)}")

    # --- CSV crudo: todos los hechos ---
    ruta_crudo = os.path.join(args.salida, "hechos_crudos.csv")
    campos = ["qname", "valor", "unit_ref", "tipo_periodo",
              "inicio", "fin", "dimensional", "context_ref"]
    with open(ruta_crudo, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=campos)
        w.writeheader()
        w.writerows(hechos)

    # --- Mapeo contra el catálogo ---
    por_qname = defaultdict(list)
    for h in hechos:
        por_qname[h["qname"]].append(h)

    mapeados = {}          # clave_canonica -> hecho elegido
    qname_usado = {}       # clave_canonica -> qname con el que se encontró
    for qname, lista in por_qname.items():
        clave = CATALOGO_QNAMES.get(qname)
        if clave and clave not in mapeados:
            mapeados[clave] = elegir_valor_principal(lista)
            qname_usado[clave] = qname

    ruta_map = os.path.join(args.salida, "hechos_mapeados.csv")
    with open(ruta_map, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["clave_canonica", "qname_usado", "valor",
                    "tipo_periodo", "fin", "unit_ref"])
        for clave in CLAVES_ESPERADAS:
            h = mapeados.get(clave)
            if h:
                w.writerow([clave, qname_usado[clave], h["valor"],
                            h["tipo_periodo"], h["fin"], h["unit_ref"]])

    # --- Reporte de cobertura ---
    encontrados = [c for c in CLAVES_ESPERADAS if c in mapeados]
    faltantes = [c for c in CLAVES_ESPERADAS if c not in mapeados]

    qnames_sin_mapear = Counter()
    for qname, lista in por_qname.items():
        if qname not in CATALOGO_QNAMES:
            qnames_sin_mapear[qname] += len(lista)

    lineas = []
    lineas.append("=" * 64)
    lineas.append("COBERTURA DEL CATÁLOGO — spike Sprint 0")
    lineas.append("=" * 64)
    pct = 100 * len(encontrados) / len(CLAVES_ESPERADAS)
    lineas.append(f"Claves encontradas: {len(encontrados)}/"
                  f"{len(CLAVES_ESPERADAS)} ({pct:.0f}%)")
    lineas.append("")
    lineas.append("-- ENCONTRADAS (clave <- qname real) --")
    for c in encontrados:
        lineas.append(f"  ✓ {c:<28} <- {qname_usado[c]}")
    lineas.append("")
    lineas.append("-- FALTANTES (revisar: extensión propia, otro qname, o no reporta) --")
    for c in faltantes:
        lineas.append(f"  ✗ {c}")
    lineas.append("")
    lineas.append("-- TOP 25 QNAMES SIN MAPEAR (candidatos a agregar al catálogo) --")
    for qname, n in qnames_sin_mapear.most_common(25):
        lineas.append(f"  {n:>4}×  {qname}")
    reporte = "\n".join(lineas)

    with open(os.path.join(args.salida, "cobertura.txt"), "w",
              encoding="utf-8") as f:
        f.write(reporte + "\n")

    print("\n" + reporte)
    print(f"\nListo. Salidas en: {args.salida}/")


# ----------------------------------------------------------------------------
# ADAPTADOR DE DESCARGA (completar tras inspeccionar el request en DevTools)
# ----------------------------------------------------------------------------
def descargar_xbrl(rut_sin_dv, anio, periodo, destino):
    """
    PENDIENTE: automatizar la descarga.

    Paso para descubrir el request:
      1. Abre el portal Consulta EEFF IFRS de la CMF en el navegador.
      2. Abre DevTools -> pestaña Network.
      3. Descarga un XBRL a mano (elige empresa, año, período).
      4. Ubica la petición que devuelve el .zip/.xbrl; copia su URL,
         método (GET/POST) y parámetros exactos.
      5. Replícala aquí con requests. Ejemplo del esqueleto:

        import requests
        url = "https://www.cmfchile.cl/..."   # <- de DevTools
        params = {"rut": rut_sin_dv, "anio": anio, "period": periodo}  # <- ajustar
        r = requests.get(url, params=params, timeout=60)
        r.raise_for_status()
        with open(destino, "wb") as f:
            f.write(r.content)

    Nota: hazlo con respeto (pausas entre requests, User-Agent propio).
    Es dato público, pero no conviene martillar el servidor.
    """
    raise NotImplementedError(
        "Completar tras capturar el request real en DevTools (ver docstring).")


if __name__ == "__main__":
    main()
