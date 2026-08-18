#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Cargador de misiones (lee los JSON del catálogo -> tabla mision)
============================================================================
- Permanentes y de temporada: cada una son 5 filas (una por nivel), unidas por 'base'.
- Semanales: 1 fila (sin niveles), ventana='semana' -> se reinician por 'periodo'.
- Bono semanal: 1 fila especial (metrica='semanales_completas').
- Idempotente: upsert por 'clave'. Para agregar/editar, cambias el JSON y re-corres.

Uso:
    python3 cargar_misiones.py --dsn postgresql://zkb:zkb@localhost:5432/zkb
"""
import os, sys, json, argparse
import psycopg2

CAT = os.path.join(os.path.dirname(__file__), "..", "..", "packages", "catalogo")


def leer(nombre):
    with open(os.path.join(CAT, nombre), encoding="utf-8") as f:
        return json.load(f)


def upsert(cur, fila):
    cur.execute(
        """INSERT INTO mision
             (clave, titulo, subtitulo, descripcion, tipo, modo, metrica, objetivo,
              recompensa_exp, recompensa_impulsos, recompensa_habilidad, ventana, icono, nivel, base, activa, orden)
           VALUES
             (%(clave)s, %(titulo)s, %(subtitulo)s, %(descripcion)s, %(tipo)s, %(modo)s, %(metrica)s, %(objetivo)s,
              %(exp)s, %(impulsos)s, %(habilidad)s, %(ventana)s, %(icono)s, %(nivel)s, %(base)s, true, %(orden)s)
           ON CONFLICT (clave) DO UPDATE SET
             titulo=EXCLUDED.titulo, subtitulo=EXCLUDED.subtitulo, descripcion=EXCLUDED.descripcion,
             tipo=EXCLUDED.tipo, modo=EXCLUDED.modo, metrica=EXCLUDED.metrica, objetivo=EXCLUDED.objetivo,
             recompensa_exp=EXCLUDED.recompensa_exp, recompensa_impulsos=EXCLUDED.recompensa_impulsos,
             recompensa_habilidad=EXCLUDED.recompensa_habilidad, ventana=EXCLUDED.ventana,
             icono=EXCLUDED.icono, nivel=EXCLUDED.nivel, base=EXCLUDED.base, activa=true, orden=EXCLUDED.orden""",
        fila,
    )


def cargar_con_niveles(cur, m, tipo, ventana, modo, orden):
    """Permanentes y temporada: una fila por nivel."""
    n = 0
    for lv in m["niveles"]:
        r = lv["recompensas"]
        upsert(cur, {
            "clave": f"{m['clave']}_n{lv['nivel']}",
            "titulo": m["nombre"], "subtitulo": m.get("subtitulo"), "descripcion": m.get("subtitulo"),
            "tipo": tipo, "modo": modo, "metrica": m["metrica"], "objetivo": lv["objetivo"],
            "exp": r.get("exp", 0), "impulsos": r.get("impulsos", 0), "habilidad": r.get("habilidad", 0),
            "ventana": ventana, "icono": r.get("icono") or m.get("icono"),
            "nivel": lv["nivel"], "base": m["clave"], "orden": orden * 10 + lv["nivel"],
        })
        n += 1
    return n


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dsn", required=True)
    args = ap.parse_args()
    conn = psycopg2.connect(args.dsn)
    cur = conn.cursor()
    total = 0

    # 1) permanentes (5 niveles c/u)
    perm = leer("misiones_permanentes.json")["misiones"]
    for i, m in enumerate(perm):
        total += cargar_con_niveles(cur, m, "permanente", "total", None, i)
    print(f"permanentes: {len(perm)} familias ({len(perm)*5} niveles)")

    # 2) semanales (1 fila c/u) + bono
    sem = leer("misiones_semanales.json")
    for i, m in enumerate(sem["misiones"]):
        r = m["recompensas"]
        upsert(cur, {
            "clave": m["clave"], "titulo": m["nombre"], "subtitulo": None, "descripcion": m.get("descripcion"),
            "tipo": "semanal", "modo": None, "metrica": m["metrica"], "objetivo": m["objetivo"],
            "exp": r.get("exp", 0), "impulsos": r.get("impulsos", 0), "habilidad": r.get("habilidad", 0),
            "ventana": "semana", "icono": None, "nivel": 1, "base": None, "orden": i,
        })
        total += 1
    b = sem["bono"]; rb = b["recompensas"]
    upsert(cur, {
        "clave": b["clave"], "titulo": b["nombre"], "subtitulo": None, "descripcion": b.get("descripcion"),
        "tipo": "semanal_bono", "modo": None, "metrica": "semanales_completas", "objetivo": len(sem["misiones"]),
        "exp": rb.get("exp", 0), "impulsos": rb.get("impulsos", 0), "habilidad": rb.get("habilidad", 0),
        "ventana": "semana", "icono": rb.get("icono"), "nivel": 1, "base": None, "orden": 99,
    })
    total += 1
    print(f"semanales: {len(sem['misiones'])} + 1 bono")

    # 3) temporada (5 niveles c/u, por modo)
    temp = leer("misiones_temporada.json")
    for modo in ("T1", "T2", "T3"):
        for i, m in enumerate(temp[modo]):
            total += cargar_con_niveles(cur, m, "temporada", "temporada", modo, i)
        print(f"temporada {modo}: {len(temp[modo])} familias")

    conn.commit()
    cur.execute("SELECT count(*) FROM mision")
    print(f"\nTotal filas mision en la base: {cur.fetchone()[0]}  ({total} cargadas/actualizadas)")
    conn.close()


if __name__ == "__main__":
    main()
