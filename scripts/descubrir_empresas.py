#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Descubridor de empresas (validación contra Yahoo)
============================================================================
Toma una lista de nemotécnicos de la Bolsa de Santiago y prueba cada uno
contra Yahoo Finance para ver cuáles tienen cotización utilizable. Con eso
sabes cuáles agregar a empresas.py con activo=True.

POR QUÉ ASÍ: la CMF identifica por RUT y la Bolsa por nemotécnico; Yahoo es
el que tiene (o no) los precios. Este script resuelve lo automatizable —qué
tickers traen datos— y te deja lo manual —el RUT y el sector de los nuevos—,
que se saca de la ficha del emisor en la CMF. No inventamos RUTs.

USO:
    python3 descubrir_empresas.py candidatos.txt

    candidatos.txt = un nemotécnico por línea, sacado de la lista de acciones
    de la Bolsa de Santiago (https://www.bolsadesantiago.com). Ej:
        SQM-B
        FALABELLA
        HABITAT
        # las líneas con # se ignoran

SALIDA:
    - Resumen en consola (cuántas con datos / sin datos).
    - catalogo_descubierto.csv  (nemo, ticker, activo, ultimo_cierre, ultima_fecha)
      -> revísalo, completa RUT/sector desde la CMF, y pega las activas en empresas.py
============================================================================
"""
import sys, csv, json, time, urllib.request
from datetime import date, datetime, timedelta

DIAS_FRESCURA = 7          # último cierre debe ser <= estos días para contar como "activo"
PAUSA = 0.7                # segundos entre llamadas (evita throttling de Yahoo)
UA = "Mozilla/5.0 (ZKB descubridor)"

def cierres_yahoo(ticker: str):
    """Devuelve (ultima_fecha, ultimo_cierre) o (None, None) si no hay datos."""
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}?range=1mo&interval=1d"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            data = json.loads(r.read().decode())
        res = data["chart"]["result"][0]
        ts = res["timestamp"]
        cierres = res["indicators"]["quote"][0]["close"]
        # último punto con cierre no nulo
        for t, c in zip(reversed(ts), reversed(cierres)):
            if c is not None:
                return date.fromtimestamp(t), round(float(c), 2)
    except Exception:
        pass
    return None, None

def main():
    if len(sys.argv) < 2:
        print("uso: python3 descubrir_empresas.py candidatos.txt"); sys.exit(1)
    nemos = []
    for linea in open(sys.argv[1], encoding="utf-8"):
        n = linea.strip()
        if n and not n.startswith("#"):
            nemos.append(n)

    hoy = date.today()
    filas, activos = [], 0
    for i, nemo in enumerate(nemos, 1):
        ticker = nemo if nemo.endswith(".SN") else nemo + ".SN"
        fecha, cierre = cierres_yahoo(ticker)
        activo = bool(fecha and (hoy - fecha).days <= DIAS_FRESCURA)
        activos += activo
        estado = "OK " if activo else ("viejo" if fecha else "sin datos")
        print(f"[{i:>3}/{len(nemos)}] {ticker:<16} {estado:<9} "
              f"{('$'+format(cierre,',.2f')) if cierre else '-':>14}  {fecha or ''}")
        filas.append({"nemo": nemo, "ticker": ticker, "activo": activo,
                      "ultimo_cierre": cierre or "", "ultima_fecha": fecha or ""})
        time.sleep(PAUSA)

    with open("catalogo_descubierto.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["nemo", "ticker", "activo", "ultimo_cierre", "ultima_fecha"])
        w.writeheader(); w.writerows(filas)

    print(f"\nListo: {activos} con datos / {len(nemos)-activos} sin datos.")
    print("Revisa catalogo_descubierto.csv, completa RUT y sector desde la CMF,")
    print("y agrega las activas a packages/catalogo/empresas.py.")

if __name__ == "__main__":
    main()
