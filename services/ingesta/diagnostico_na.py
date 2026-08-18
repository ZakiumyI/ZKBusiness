#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Diagnóstico de N/A
============================================================================
Sobre todas las empresas cargadas, cuenta por indicador cuántas lo tienen en
N/A y clasifica la CAUSA raíz (el primitivo faltante) en tres tipos:

  · AUSENTE      el concepto no está en el XBRL bajo ningún qname conocido
                 -> N/A legítimo (tipo 1). No se calcula, es correcto.
  · EXTRACCIÓN   un qname que SÍ mapeamos está en el crudo pero no se resolvió
                 -> bug de extracción, recuperable ya (tipo 2).
  · POSIBLE MAPEO aparece en el crudo un qname no mapeado que, por palabra
                 clave, parece ser el concepto -> recuperable agregándolo.

Así distingues "N/A porque no aplica" de "N/A porque dejamos el dato afuera".

Uso:
  PYTHONPATH=../../packages/catalogo python3 diagnostico_na.py \
      --dsn "postgresql://zkb:zkb@localhost:5432/zkb"
============================================================================
"""
import argparse
from collections import Counter, defaultdict

import psycopg2

from catalogo import catalogo, indicadores_disponibles

PRIM_QNAMES = {p["clave"]: p["qnames"] for p in catalogo["primitivos"]}
IND = {i["clave"]: i for i in catalogo["indicadores"]}

# Palabras clave para detectar un concepto bajo un qname que NO mapeamos.
KEYWORDS = {
    "costo_ventas": ["costofsales", "costodeventa", "costoventa", "costoexplotacion", "costesdeventa"],
    "ganancia_bruta": ["grossprofit", "gananciabruta", "margenbruto", "resultadobruto"],
    "inventarios": ["inventor", "existencias"],
    "cuentas_por_cobrar": ["tradereceivable", "cuentasporcobrar", "deudorescomerciales", "receivable"],
    "cuentas_por_pagar": ["tradeandother", "cuentasporpagar", "acreedorescomerciales", "payable"],
    "depreciacion_amortizacion": ["depreciation", "amortis", "amortiz", "depreciac"],
    "ingresos_financieros": ["financeincome", "ingresosfinanc"],
    "costos_financieros": ["financecosts", "costosfinanc", "gastosfinanc"],
}


def run(dsn):
    conn = psycopg2.connect(dsn)
    cur = conn.cursor()
    cur.execute("""
        SELECT e.id, e.razon_social, rv.id
        FROM empresa e JOIN reporte_vigente rv ON rv.empresa_id = e.id
        ORDER BY e.razon_social
    """)
    empresas = cur.fetchall()
    total = len(empresas)
    if total == 0:
        print("No hay empresas con reporte vigente.")
        return

    na_indicador = Counter()
    na_ind_precio = Counter()
    falta_primitivo = Counter()
    clasif = defaultdict(Counter)           # primitivo -> {ausente, extraccion, mapeo}
    candidatos = defaultdict(Counter)       # primitivo -> Counter(qname candidato)

    for eid, nom, rid in empresas:
        cur.execute("SELECT concepto FROM hecho WHERE reporte_id=%s", (rid,))
        presentes = {r[0] for r in cur.fetchall()}
        cur.execute("SELECT DISTINCT qname FROM hecho_crudo WHERE reporte_id=%s", (rid,))
        raw = {r[0] for r in cur.fetchall()}
        raw_lower = {q.lower() for q in raw}

        disp = indicadores_disponibles(presentes)
        for clave in disp["na"]:
            if IND.get(clave, {}).get("dependencia") == "precio":
                na_ind_precio[clave] += 1
            else:
                na_indicador[clave] += 1

        for clave, qns in PRIM_QNAMES.items():
            if clave in presentes:
                continue
            falta_primitivo[clave] += 1
            if any(q in raw for q in qns):
                clasif[clave]["extraccion"] += 1
            else:
                kws = KEYWORDS.get(clave, [])
                hit = next((q for q in raw if any(k in q.lower() for k in kws)), None)
                if hit:
                    clasif[clave]["mapeo"] += 1
                    candidatos[clave][hit] += 1
                else:
                    clasif[clave]["ausente"] += 1

    print(f"\n{'='*70}\nDIAGNÓSTICO DE N/A — {total} empresas\n{'='*70}")

    print("\n── Indicadores fundamentales en N/A (cuántas empresas) ──")
    for clave, n in na_indicador.most_common():
        print(f"  {clave:<28} {n}/{total}")
    if not na_indicador:
        print("  (ninguno)")

    print("\n── Indicadores de valoración en N/A (dependen de precio de mercado) ──")
    for clave, n in na_ind_precio.most_common():
        print(f"  {clave:<28} {n}/{total}  (Fase 2: falta feed de mercado)")

    print("\n── Causa raíz: primitivos faltantes y su clasificación ──")
    print(f"  {'primitivo':<28} {'faltan':>6}  {'ausente':>8} {'extracc.':>8} {'mapeo':>6}")
    for clave, n in falta_primitivo.most_common():
        c = clasif[clave]
        print(f"  {clave:<28} {n:>6}  {c['ausente']:>8} {c['extraccion']:>8} {c['mapeo']:>6}")

    recuperables = {k: v for k, v in candidatos.items() if v}
    if recuperables:
        print("\n── ⚠️  Candidatos a MAPEAR (qname en el crudo que parece el concepto) ──")
        for clave, cnt in recuperables.items():
            for qname, veces in cnt.most_common(3):
                print(f"  {clave:<24} <- {qname}  (en {veces} empresas)")
    else:
        print("\n── No se detectaron candidatos a mapear: los N/A son ausentes o de precio. ──")

    extraccion = {k: c['extraccion'] for k, c in clasif.items() if c['extraccion']}
    if extraccion:
        print("\n── ⚠️  Bugs de EXTRACCIÓN (qname conocido en el crudo, no resuelto) ──")
        for clave, n in extraccion.items():
            print(f"  {clave}: {n} empresas — revisar el parser/selección de contexto")

    print()
    conn.close()


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Diagnóstico de N/A ZKB")
    ap.add_argument("--dsn", required=True)
    args = ap.parse_args()
    run(args.dsn)
