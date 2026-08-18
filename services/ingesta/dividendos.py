#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Worker de dividendos (Yahoo)
============================================================================
Baja el historial de dividendos por acción de cada empresa (yfinance) y lo
guarda en la tabla `dividendo`. La ficha muestra cuándo pagó y cuánto, y el
yield (dividendos de los últimos 12 meses ÷ precio).

⚠️  La cobertura de Yahoo para tickers chilenos (.SN) es irregular. Usa
    --rut <RUT> --print para verificar una empresa antes de poblar todo.

Uso:
  # verificar una empresa (no toca la base):
  PYTHONPATH=../../packages/catalogo python3 dividendos.py --rut 90749000 --print
  # poblar la base para todas:
  PYTHONPATH=../../packages/catalogo python3 dividendos.py \
      --dsn "postgresql://zkb:zkb@localhost:5432/zkb"

Dependencias: yfinance, psycopg2-binary, pandas
============================================================================
"""
import argparse
import time

from empresas import EMPRESAS  # rut -> (nombre, sector, ticker)


def bajar_dividendos(ticker: str):
    import yfinance as yf
    divs = yf.Ticker(ticker).dividends  # Serie pandas: index=fecha, valor=monto/acción
    if divs is None or len(divs) == 0:
        return []
    out = []
    for fecha, monto in divs.items():
        out.append((fecha.date().isoformat(), float(monto)))
    return out


def empresa_id_por_rut(conn, rut):
    cur = conn.cursor()
    cur.execute("SELECT id FROM empresa WHERE rut=%s", (rut,))
    row = cur.fetchone()
    return row[0] if row else None


def guardar(conn, empresa_id, dividendos):
    cur = conn.cursor()
    n = 0
    for fecha, monto in dividendos:
        cur.execute(
            """INSERT INTO dividendo (empresa_id, fecha, monto, moneda, fuente)
               VALUES (%s,%s,%s,'CLP','yahoo')
               ON CONFLICT (empresa_id, fecha) DO NOTHING""",
            (empresa_id, fecha, round(monto, 4)),
        )
        n += cur.rowcount
    conn.commit()
    return n


def run(dsn):
    import psycopg2
    conn = psycopg2.connect(dsn)
    total = 0
    con_datos = 0
    for rut, (nombre, _sector, ticker) in EMPRESAS.items():
        eid = empresa_id_por_rut(conn, rut)
        if not eid:
            print(f"  · {nombre}: no está en empresa, saltando")
            continue
        try:
            divs = bajar_dividendos(ticker)
            nuevos = guardar(conn, eid, divs)
            total += nuevos
            if divs:
                con_datos += 1
                print(f"  ✓ {nombre}: {len(divs)} dividendos ({nuevos} nuevos), último {divs[-1][0]}")
            else:
                print(f"  — {nombre}: sin dividendos en Yahoo")
        except Exception as e:
            print(f"  ✗ {nombre}: {str(e)[:60]}")
        time.sleep(0.4)
    conn.close()
    print(f"\nEmpresas con dividendos: {con_datos} · registros nuevos: {total}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Dividendos Yahoo -> tabla dividendo")
    ap.add_argument("--dsn")
    ap.add_argument("--rut", type=int, help="probar un RUT e imprimir (no toca la base)")
    ap.add_argument("--print", action="store_true", dest="solo_print")
    args = ap.parse_args()

    if args.rut and args.solo_print:
        info = EMPRESAS.get(args.rut)
        if not info:
            ap.error("RUT no está en el registro de empresas")
        ticker = info[2]
        divs = bajar_dividendos(ticker)
        print(f"{info[0]} ({ticker}): {len(divs)} dividendos")
        for fecha, monto in divs[-12:]:
            print(f"  {fecha}  ${monto:,.2f} por acción")
    elif args.dsn:
        run(args.dsn)
    else:
        ap.error("usa --dsn para poblar, o --rut N --print para probar")
