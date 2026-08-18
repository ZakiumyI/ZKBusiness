#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Ingesta de valores de bancos (API CMF Bancos)
============================================================================
Baja, para cada banco IPSA, los totales del estado de resultados, del balance
y el índice de Basilea, y los guarda como indicadores mensuales.

Fuente: API CMF Bancos (https://api.cmfchile.cl). Requiere CMF_API_KEY.
Límite: 10.000 llamadas/mes -> este worker hace 3 llamadas por banco por mes.
Atribución obligatoria: mostrar "Fuente: CMF" + enlace en la app.

Uso:
    CMF_API_KEY=xxx python3 bancos.py --dsn postgresql://zkb:zkb@localhost:5432/zkb [--anio 2024 --mes 12]
============================================================================
"""
import os, sys, json, argparse, urllib.request
from datetime import date
import psycopg2

BASE = "https://api.cmfchile.cl/api-sbifv3/recursos_api"

# Código SBIF (3 dígitos) de cada banco IPSA. El RUT se confirma con la ficha.
BANCOS = {
    "001": 97004000,  # Banco de Chile
    "016": 97006000,  # BCI  (confirmar código con /instituciones)
    "037": 97036000,  # Santander-Chile (confirmar)
    "039": 97023000,  # Itaú Chile (confirmar)
}

# Códigos de cuenta -> indicador del catálogo.
RESULTADOS = {
    "520000000": "margen_interes",
    "470000000": "provisiones",
    "580000000": "resultado_op",
    "590000000": "utilidad_banco",
}
BALANCE = {
    "100000000": "activos_bancarios",
    "300000000": "patrimonio_banco",
    "500000000": "colocaciones",
}
# depósitos = suma de vista + plazo
BALANCE_DEPOSITOS = ["241000000", "242000000"]


def a_numero(txt: str) -> float:
    """'52.095.441.680.776,00' -> 52095441680776.0"""
    if txt is None:
        return 0.0
    return float(txt.replace(".", "").replace(",", "."))


def pedir(recurso: str, apikey: str) -> dict:
    url = f"{BASE}/{recurso}?apikey={apikey}&formato=json"
    req = urllib.request.Request(url, headers={"User-Agent": "ZKB/bancos"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode())


def extraer(filas: list, mapa: dict) -> dict:
    """De la lista de cuentas, saca {indicador: monto} para los códigos del mapa."""
    out = {}
    for f in filas:
        cod = f.get("CodigoCuenta")
        if cod in mapa:
            out[mapa[cod]] = a_numero(f.get("MonedaTotal"))
    return out


def indicadores_banco(codigo: str, anio: int, mes: int, apikey: str) -> dict:
    mm = f"{mes:02d}"
    vals = {}
    # 1) estado de resultados
    r = pedir(f"resultados/{anio}/{mm}/instituciones/{codigo}", apikey)
    vals.update(extraer(r.get("CodigosEstadosDeResultado", []), RESULTADOS))
    # 2) balance
    b = pedir(f"balances/{anio}/{mm}/instituciones/{codigo}", apikey)
    filas_b = b.get("CodigosBalances", [])
    vals.update(extraer(filas_b, BALANCE))
    dep = sum(a_numero(f.get("MonedaTotal")) for f in filas_b if f.get("CodigoCuenta") in BALANCE_DEPOSITOS)
    vals["depositos"] = dep
    # 3) ratios calculados
    if vals.get("patrimonio_banco"):
        vals["roe"] = round(100 * vals.get("utilidad_banco", 0) / vals["patrimonio_banco"], 2)
    if vals.get("activos_bancarios"):
        vals["roa"] = round(100 * vals.get("utilidad_banco", 0) / vals["activos_bancarios"], 2)
    # 4) índice de eficiencia = gastos de apoyo / ingresos operacionales (aprox)
    #    usamos resultado_op y margen como base disponible; se afina si hace falta.
    # 5) Basilea (endpoint dedicado). Defensivo: si cambia la estructura, se omite.
    b = basilea(codigo, anio, mes, apikey)
    if b is not None:
        vals["basilea"] = b
    return vals


def basilea(codigo: str, anio: int, mes: int, apikey: str):
    """Índice de adecuación de capital (patrimonio efectivo / activos ponderados).
    La estructura del recurso 'adecuacion' puede variar; si no se reconoce, None."""
    mm = f"{mes:02d}"
    try:
        d = pedir(f"adecuacion/anhos/{anio}/meses/{mm}/instituciones/{codigo}/indicadores/capbas", apikey)
    except Exception:
        return None
    # busca el primer valor numérico plausible en la respuesta
    def hurga(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if "valor" in k.lower() or "indicador" in k.lower():
                    try:
                        return a_numero(str(v))
                    except Exception:
                        pass
                r = hurga(v)
                if r is not None:
                    return r
        elif isinstance(o, list):
            for x in o:
                r = hurga(x)
                if r is not None:
                    return r
        return None
    return hurga(d)


def empresa_id_de(conn, rut: int):
    cur = conn.cursor()
    cur.execute("SELECT id FROM empresa WHERE rut = %s", (rut,))
    row = cur.fetchone()
    return row[0] if row else None


def guardar(conn, empresa_id: int, anio: int, mes: int, vals: dict) -> int:
    cur = conn.cursor()
    n = 0
    for ind, val in vals.items():
        cur.execute(
            """INSERT INTO indicador_banco (empresa_id, anio, mes, indicador, valor)
               VALUES (%s, %s, %s, %s, %s)
               ON CONFLICT (empresa_id, anio, mes, indicador)
               DO UPDATE SET valor = EXCLUDED.valor, actualizado = now()""",
            (empresa_id, anio, mes, ind, val),
        )
        n += 1
    conn.commit()
    return n


def existe_mes(codigo: str, anio: int, mes: int, apikey: str) -> bool:
    """True si la CMF ya publicó ese mes para el banco (evita pedir meses inexistentes)."""
    try:
        r = pedir(f"resultados/{anio}/{mes:02d}/instituciones/{codigo}", apikey)
        return bool(r.get("CodigosEstadosDeResultado"))
    except Exception:
        return False


def mes_mas_reciente(codigo: str, apikey: str, desde: date, atras: int = 6):
    """Retrocede desde 'desde' hasta encontrar el mes publicado más reciente (o None)."""
    anio, mes = desde.year, desde.month
    for _ in range(atras):
        mes -= 1
        if mes == 0:
            mes = 12; anio -= 1
        if existe_mes(codigo, anio, mes, apikey):
            return anio, mes
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dsn", required=True)
    ap.add_argument("--anio", type=int, default=None)
    ap.add_argument("--mes", type=int, default=None)
    ap.add_argument("--dry", action="store_true", help="solo mostrar, sin escribir en la base")
    args = ap.parse_args()

    apikey = os.environ.get("CMF_API_KEY")
    if not apikey:
        print("Falta CMF_API_KEY en el entorno", file=sys.stderr); sys.exit(1)

    # si no se pasa mes explícito, buscar el mes publicado más reciente
    hoy = date.today()
    if args.anio and args.mes:
        anio, mes = args.anio, args.mes
    else:
        ref = mes_mas_reciente("001", apikey, hoy)  # usa Banco de Chile como referencia
        if ref is None:
            print("No se encontró un mes publicado reciente en la CMF.", file=sys.stderr); sys.exit(1)
        anio, mes = ref
        print(f"Mes disponible más reciente en la CMF: {anio}-{mes:02d}")

    conn = None if args.dry else psycopg2.connect(args.dsn)
    total = 0
    for codigo, rut in BANCOS.items():
        try:
            vals = indicadores_banco(codigo, anio, mes, apikey)
        except Exception as e:
            print(f"  banco {codigo}: error {e}", file=sys.stderr); continue
        print(f"banco {codigo} (rut {rut}) {anio}-{mes:02d}: {len(vals)} indicadores")
        for ind, monto in vals.items():
            print(f"    {ind:<20} {monto:>20,.2f}")
        if conn is not None:
            eid = empresa_id_de(conn, rut)
            if eid is None:
                print(f"    (aviso: rut {rut} no está en la tabla empresa; no se guarda)", file=sys.stderr)
            else:
                guardar(conn, eid, anio, mes, vals)
                print(f"    -> guardados en empresa_id {eid}")
        total += len(vals)
    if conn is not None:
        conn.close()
    print(f"\nTotal indicadores {'extraídos' if args.dry else 'guardados'}: {total}")


if __name__ == "__main__":
    main()
