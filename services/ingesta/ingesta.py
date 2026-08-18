#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Orquestador de ingesta masiva
============================================================================
Recorre empresas × períodos, baja el XBRL que falte (descargador) y lo ingesta
(loader). Incremental: si el período ya está en la base, lo salta — no re-baja
ni re-parsea. Pensado para correr a diario detectando períodos nuevos, o en un
backfill inicial de varios años.

Uso:
  PYTHONPATH=../../packages/catalogo python3 ingesta.py \
      --dsn "postgresql://user:pass@localhost:5432/zkb" \
      --desde 2020 --hasta 2024
============================================================================
"""
import argparse
import calendar
import datetime as dt

import psycopg2
import requests

import descargador as D
import loader as L

# RUT a recorrer: fuente única en packages/catalogo/empresas.py
from empresas import RUTS as EMPRESAS

MESES = [3, 6, 9, 12]  # cierres trimestrales


def ya_ingestado(conn, rut, anio, mes) -> bool:
    fecha_cierre = dt.date(anio, mes, calendar.monthrange(anio, mes)[1])
    with conn.cursor() as cur:
        cur.execute("""
            SELECT 1 FROM reporte r JOIN empresa e ON e.id = r.empresa_id
            WHERE e.rut = %s AND r.fecha_cierre = %s LIMIT 1
        """, (rut, fecha_cierre))
        return cur.fetchone() is not None


def run(dsn, desde, hasta, muestra_dir):
    conn = psycopg2.connect(dsn)
    L.sembrar_conceptos(conn)
    session = requests.Session()
    session.headers["User-Agent"] = D.USER_AGENT

    nuevos = saltados = sin_dato = errores = 0
    try:
        for rut in EMPRESAS:
            for anio in range(desde, hasta + 1):
                for mes in MESES:
                    # no pedir períodos futuros
                    if dt.date(anio, mes, 1) > dt.date.today():
                        continue
                    if ya_ingestado(conn, rut, anio, mes):
                        saltados += 1
                        continue
                    try:
                        ruta = D.descargar(rut, anio, mes, muestra_dir, session=session)
                        if not ruta:
                            sin_dato += 1
                            continue
                        facts = L.parsear_xbrl(ruta)
                        meta = L.extraer_meta(ruta, facts)
                        r = L.poblar(conn, facts, meta)
                        nuevos += 1
                        print(f"  ✓ rut={rut} {anio}-{mes:02d}  "
                              f"arquetipo={r['arquetipo']}  prim={r['primitivos']}")
                    except Exception as e:
                        errores += 1
                        print(f"  ✗ rut={rut} {anio}-{mes:02d}: {type(e).__name__}: {e}")
    finally:
        session.close()
        conn.close()
    print(f"\nResumen: nuevos={nuevos} saltados={saltados} "
          f"sin_dato={sin_dato} errores={errores}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Ingesta masiva ZKB")
    ap.add_argument("--dsn", required=True)
    ap.add_argument("--desde", type=int, default=2020)
    ap.add_argument("--hasta", type=int, default=dt.date.today().year)
    ap.add_argument("--dir", default="./muestra")
    args = ap.parse_args()
    run(args.dsn, args.desde, args.hasta, args.dir)
