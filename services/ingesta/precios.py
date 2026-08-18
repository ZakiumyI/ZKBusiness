#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Worker de precios (Yahoo Finance)
============================================================================
Baja el precio de CIERRE DIARIO de cada empresa desde Yahoo (sufijo .SN) y lo
guarda incremental en la tabla `precio`. Pensado para correr a diario (2am),
después del cierre del mercado.

Incremental: por empresa, baja solo desde el día siguiente al último cierre
guardado. La primera vez hace backfill de `--backfill` días.

⚠️  yfinance usa endpoints no oficiales de Yahoo (ToS gris para uso comercial).
    OK para MVP; si escalas a producto comercial, revisa un feed licenciado.

Uso:
  PYTHONPATH=../../packages/catalogo python3 precios.py \
      --dsn "postgresql://zkb:zkb@localhost:5432/zkb" --backfill 400

Dependencias: yfinance, psycopg2-binary
============================================================================
"""
import argparse
import datetime as dt

import psycopg2
from psycopg2.extras import execute_values

# Tickers de Yahoo por RUT: fuente única en packages/catalogo/empresas.py
from empresas import TICKERS_YAHOO


def fetch_cierres(ticker: str, desde: dt.date):
    """Descarga cierres diarios desde `desde`. Devuelve [(date, cierre_float)]."""
    import yfinance as yf
    hist = yf.Ticker(ticker).history(start=desde.isoformat(), auto_adjust=False)
    return [(idx.date(), float(row["Close"])) for idx, row in hist.iterrows()]


def empresa_id_por_rut(conn, rut):
    with conn.cursor() as cur:
        cur.execute("SELECT id FROM empresa WHERE rut=%s", (rut,))
        r = cur.fetchone()
        return r[0] if r else None


def ultima_fecha(conn, empresa_id):
    with conn.cursor() as cur:
        cur.execute("SELECT max(fecha) FROM precio WHERE empresa_id=%s", (empresa_id,))
        return cur.fetchone()[0]


def set_ticker(conn, empresa_id, ticker):
    with conn.cursor() as cur:
        cur.execute("UPDATE empresa SET ticker_yahoo=%s WHERE id=%s", (ticker, empresa_id))
    conn.commit()


def guardar_precios(conn, empresa_id, series):
    """Upsert de [(fecha, cierre)] en la tabla precio. Idempotente."""
    if not series:
        return 0
    filas = [(empresa_id, f, c, "CLP", "yahoo") for f, c in series]
    with conn.cursor() as cur:
        execute_values(cur, """
            INSERT INTO precio (empresa_id, fecha, cierre, moneda, fuente)
            VALUES %s
            ON CONFLICT (empresa_id, fecha) DO UPDATE SET cierre = EXCLUDED.cierre
        """, filas)
    conn.commit()
    return len(filas)


def run(dsn, dias_backfill=400):
    conn = psycopg2.connect(dsn)
    hoy = dt.date.today()
    total = 0
    for rut, ticker in TICKERS_YAHOO.items():
        eid = empresa_id_por_rut(conn, rut)
        if eid is None:
            print(f"  · rut {rut} no está en empresa, saltando")
            continue
        set_ticker(conn, eid, ticker)
        ult = ultima_fecha(conn, eid)
        desde = (ult + dt.timedelta(days=1)) if ult else (hoy - dt.timedelta(days=dias_backfill))
        if desde > hoy:
            print(f"  · {ticker}: al día")
            continue
        try:
            series = fetch_cierres(ticker, desde)
        except Exception as e:
            print(f"  ✗ {ticker}: {type(e).__name__}: {e}")
            continue
        n = guardar_precios(conn, eid, series)
        print(f"  ✓ {ticker}: {n} cierres desde {desde}")
        total += n
    conn.close()
    print(f"\nTotal: {total} cierres guardados")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Worker de precios ZKB (Yahoo)")
    ap.add_argument("--dsn", required=True)
    ap.add_argument("--backfill", type=int, default=400, help="días de histórico la 1ª vez")
    args = ap.parse_args()
    run(args.dsn, args.backfill)
