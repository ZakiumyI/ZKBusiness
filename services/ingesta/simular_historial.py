#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Simulador de historial (siembra de transacciones)
============================================================================
Genera compras y ventas en fechas pasadas usando los PRECIOS REALES que ya
tienes cargados, con el mismo spread del motor (compra ×1.005, venta ×0.995),
para que las gráficas del Simulador tengan un historial que reconstruir.

Deja la cartera consistente: escribe transacciones, posiciones y actualiza el
efectivo/aportado, de modo que el estado "de hoy" cuadre con las operaciones.

⚠️  REINICIA el juego del usuario indicado: borra sus transacciones y
    posiciones actuales antes de sembrar. Úsalo cuando quieras un historial
    limpio de demostración.

Uso:
  python3 simular_historial.py \
    --dsn "postgresql://zkb:zkb@localhost:5432/zkb" \
    --email zaki@zkb.cl --empresas 5 --dias 180 --capital 10000000

Dependencias: psycopg2-binary
============================================================================
"""
import argparse
import datetime as dt
import random

import psycopg2

FACTOR_COMPRA = 1.005
FACTOR_VENTA = 0.995


def empresas_con_precios(cur, desde, n):
    cur.execute(
        """SELECT p.empresa_id, e.razon_social, COUNT(*) AS dias
             FROM precio p JOIN empresa e ON e.id = p.empresa_id
            WHERE p.fecha >= %s
            GROUP BY p.empresa_id, e.razon_social
           HAVING COUNT(*) >= 20
            ORDER BY dias DESC""",
        (desde,),
    )
    filas = cur.fetchall()
    random.shuffle(filas)
    return filas[:n]


def precios_de(cur, empresa_id, desde):
    cur.execute(
        "SELECT fecha, cierre FROM precio WHERE empresa_id=%s AND fecha>=%s ORDER BY fecha",
        (empresa_id, desde),
    )
    return [(f.isoformat() if hasattr(f, "isoformat") else str(f)[:10], float(c)) for f, c in cur.fetchall()]


def run(dsn, email, n_empresas, dias, capital, seed):
    random.seed(seed)
    conn = psycopg2.connect(dsn)
    cur = conn.cursor()

    cur.execute("SELECT id FROM usuario WHERE email=%s", (email,))
    row = cur.fetchone()
    if not row:
        print(f"No existe el usuario {email}")
        return
    uid = row[0]

    desde = (dt.date.today() - dt.timedelta(days=dias)).isoformat()
    empresas = empresas_con_precios(cur, desde, n_empresas)
    if not empresas:
        print("No hay empresas con suficiente historial de precios.")
        return
    print(f"Empresas elegidas: {', '.join(e[1] for e in empresas)}")

    # precios por empresa y calendario de fechas
    precios = {}
    fechas_set = set()
    for eid, _nombre, _d in empresas:
        serie = precios_de(cur, eid, desde)
        precios[eid] = dict(serie)
        fechas_set.update(precios[eid].keys())
    fechas = sorted(fechas_set)
    if len(fechas) < 5:
        print("Muy pocas fechas de precios para simular.")
        return
    inicio = fechas[0]

    # --- reiniciar la cartera del usuario ---
    cur.execute("SELECT id FROM cartera WHERE usuario_id=%s", (uid,))
    c = cur.fetchone()
    if c:
        cid = c[0]
        cur.execute("DELETE FROM transaccion WHERE cartera_id=%s", (cid,))
        cur.execute("DELETE FROM posicion WHERE cartera_id=%s", (cid,))
        cur.execute(
            """UPDATE cartera SET modo='inicial', capital_inicial=%s, aporte_mensual=0,
                      efectivo=%s, aportado=%s, inicio=%s, ultimo_aporte=%s WHERE id=%s""",
            (capital, capital, capital, inicio, inicio, cid),
        )
    else:
        cur.execute(
            """INSERT INTO cartera (usuario_id,modo,capital_inicial,aporte_mensual,efectivo,aportado,inicio,ultimo_aporte)
               VALUES (%s,'inicial',%s,0,%s,%s,%s,%s) RETURNING id""",
            (uid, capital, capital, capital, inicio, inicio),
        )
        cid = cur.fetchone()[0]

    # --- simulación ---
    cash = float(capital)
    holdings = {eid: {"cant": 0, "costo": 0.0} for eid, _, _ in empresas}
    txs = []  # (fecha, empresa_id, tipo, cantidad, precio, monto)

    def precio_en(eid, fecha):
        return precios[eid].get(fecha)

    # 1) compra inicial: repartir ~60% del capital entre las empresas
    presupuesto = capital * 0.6 / len(empresas)
    for eid, _n, _d in empresas:
        p = precio_en(eid, inicio)
        if not p:
            continue
        precio = p * FACTOR_COMPRA
        q = int(presupuesto // precio)
        if q < 1:
            continue
        monto = q * precio
        cash -= monto
        holdings[eid]["cant"] += q
        holdings[eid]["costo"] += monto
        txs.append((inicio, eid, "compra", q, precio, monto))

    # 2) operaciones aleatorias a lo largo del período
    dias_operables = fechas[1:]
    n_ops = max(8, len(empresas) * 4)
    for _ in range(n_ops):
        fecha = random.choice(dias_operables)
        eid = random.choice([e[0] for e in empresas])
        p = precio_en(eid, fecha)
        if not p:
            continue
        if random.random() < 0.5 and holdings[eid]["cant"] > 0:
            # vender una fracción
            q = max(1, int(holdings[eid]["cant"] * random.uniform(0.2, 0.6)))
            q = min(q, holdings[eid]["cant"])
            precio = p * FACTOR_VENTA
            monto = q * precio
            costo_vendido = (q / holdings[eid]["cant"]) * holdings[eid]["costo"]
            holdings[eid]["cant"] -= q
            holdings[eid]["costo"] -= costo_vendido
            cash += monto
            txs.append((fecha, eid, "venta", q, precio, monto))
        else:
            # comprar con parte del efectivo
            precio = p * FACTOR_COMPRA
            budget = cash * random.uniform(0.05, 0.2)
            q = int(budget // precio)
            if q < 1:
                continue
            monto = q * precio
            cash -= monto
            holdings[eid]["cant"] += q
            holdings[eid]["costo"] += monto
            txs.append((fecha, eid, "compra", q, precio, monto))

    # 3) escribir transacciones (ordenadas por fecha)
    txs.sort(key=lambda t: t[0])
    for fecha, eid, tipo, q, precio, monto in txs:
        cur.execute(
            """INSERT INTO transaccion (cartera_id,empresa_id,tipo,cantidad,precio,monto,fecha)
               VALUES (%s,%s,%s,%s,%s,%s,%s)""",
            (cid, eid, tipo, round(q, 4), round(precio, 4), round(monto, 2), fecha),
        )

    # 4) posiciones finales + efectivo
    for eid, h in holdings.items():
        if h["cant"] > 0:
            cur.execute(
                """INSERT INTO posicion (cartera_id,empresa_id,cantidad,costo_total)
                   VALUES (%s,%s,%s,%s)""",
                (cid, eid, round(h["cant"], 4), round(h["costo"], 2)),
            )
    cur.execute("UPDATE cartera SET efectivo=%s WHERE id=%s", (round(cash, 2), cid))

    conn.commit()
    conn.close()

    compras = sum(1 for t in txs if t[2] == "compra")
    ventas = sum(1 for t in txs if t[2] == "venta")
    print(f"Sembrado: {len(txs)} transacciones ({compras} compras, {ventas} ventas)")
    print(f"Período: {inicio} → hoy · efectivo final ${round(cash):,}")
    print("Abre el Simulador y revisa las gráficas (Cartera / Por empresa / Balance).")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Siembra historial de simulación con precios reales")
    ap.add_argument("--dsn", required=True)
    ap.add_argument("--email", required=True, help="usuario cuya cartera se siembra")
    ap.add_argument("--empresas", type=int, default=5)
    ap.add_argument("--dias", type=int, default=180)
    ap.add_argument("--capital", type=int, default=10_000_000)
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()
    run(args.dsn, args.email, args.empresas, args.dias, args.capital, args.seed)
