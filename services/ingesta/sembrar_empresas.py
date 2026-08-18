#!/usr/bin/env python3
"""
Inserta en la tabla `empresa` las empresas del catálogo (empresas.py) que aún
no existen. Idempotente: no toca las que ya están. Calcula el dígito verificador.

Uso:
    python3 sembrar_empresas.py --dsn postgresql://zkb:zkb@localhost:5432/zkb
"""
import sys, os, argparse
import psycopg2

# permite importar empresas.py del catálogo
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "packages", "catalogo"))
import empresas  # noqa: E402


def digito_verificador(rut: int) -> str:
    s, m = 0, 2
    for d in reversed(str(rut)):
        s += int(d) * m
        m = 2 if m == 7 else m + 1
    r = 11 - (s % 11)
    return {10: "K", 11: "0"}.get(r, str(r))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dsn", required=True)
    args = ap.parse_args()
    conn = psycopg2.connect(args.dsn)
    cur = conn.cursor()

    nuevas = 0
    for rut, (nombre, sector, ticker, activo) in empresas.EMPRESAS.items():
        cur.execute("SELECT 1 FROM empresa WHERE rut = %s", (rut,))
        if cur.fetchone():
            continue
        dv = digito_verificador(rut)
        cur.execute(
            """INSERT INTO empresa (rut, dv, razon_social, sector, tiene_bloque_bancario, presentacion_resultado)
               VALUES (%s, %s, %s, %s, false, 'funcion')""",
            (rut, dv, nombre, sector),
        )
        print(f"  + {rut}-{dv}  {ticker:<14} {nombre}")
        nuevas += 1
    conn.commit()
    cur.execute("SELECT count(*) FROM empresa")
    print(f"\nInsertadas {nuevas} nuevas. Total en la base: {cur.fetchone()[0]}")
    conn.close()


if __name__ == "__main__":
    main()
