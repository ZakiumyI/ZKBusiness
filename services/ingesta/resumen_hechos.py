#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Resumen de hechos esenciales (extracción de PDF)
============================================================================
Para cada hecho esencial de empresa sin resumen, descarga su documento de la
CMF, extrae el texto y guarda un fragmento como resumen (para el modal).

⚠️  No copiamos el documento completo: solo un fragmento inicial como resumen,
    y el modal siempre enlaza al original en la CMF.

Notas honestas:
  - Algunos documentos son PDF escaneados (imágenes) → no tienen texto que
    extraer; esos se saltan.
  - El fragmento inicial suele incluir el encabezado/carta formal; es lo que
    hay sin un análisis más fino.
  - La URL de la CMF puede requerir la sesión del sitio; el worker la establece.

Uso:
  # probar un documento (no toca la base):
  python3 resumen_hechos.py --print "https://www.cmfchile.cl/sitio/aplic/serdoc/ver_sgd.php?..."
  # poblar resúmenes faltantes:
  python3 resumen_hechos.py --dsn "postgresql://zkb:zkb@localhost:5432/zkb" --limite 50

Dependencias: requests, pdfminer.six, psycopg2-binary
============================================================================
"""
import argparse
import io
import re

import requests
from pdfminer.high_level import extract_text

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"


def sesion_cmf():
    s = requests.Session()
    s.headers.update({"User-Agent": UA, "Accept-Language": "es-CL,es;q=0.9"})
    try:  # cookie de sesión del sitio
        s.get("https://www.cmfchile.cl/institucional/inc/inc_home.php", timeout=30)
    except Exception:
        pass
    return s


def _limpiar(texto):
    texto = re.sub(r"\s+", " ", texto or "").strip()
    return texto


# Los hechos esenciales siguen una plantilla: encabezado formal + "…informamos
# en carácter de Hecho Esencial que <CONTENIDO>". Cortamos el preámbulo y
# arrancamos en el contenido real.
_CORTES = [
    r"car[aá]cter de hecho esencial[,\s]*que\s+",
    r"comunica(?:mos|r)?\s+(?:a\s+usted\s+)?que\s+",
    r"informa(?:mos|r)?\s+(?:a\s+usted\s+)?que\s+",
    r"pone(?:mos|r)?\s+en\s+(?:su\s+)?conocimiento\s+(?:de\s+usted\s+)?que\s+",
    r"cumpl[ea]me\s+(?:informar|comunicar)\s+(?:a\s+usted\s+)?que\s+",
    r"hago\s+presente\s+que\s+",
]


def _recortar_encabezado(texto):
    for pat in _CORTES:
        m = re.search(pat, texto, re.IGNORECASE)
        if m and len(texto) - m.end() >= 40:  # que quede contenido suficiente
            t = texto[m.end():].strip()
            return t[:1].upper() + t[1:] if t else texto
    # fallback: saltar el saludo formal
    m = re.search(r"de nuestra consideraci[oó]n[:.]?\s*", texto, re.IGNORECASE)
    if m:
        return texto[m.end():].strip()
    return texto


def extraer_resumen(session, url, largo=400):
    r = session.get(url, timeout=60)
    r.raise_for_status()
    ct = (r.headers.get("Content-Type") or "").lower()
    contenido = r.content
    if "pdf" in ct or contenido[:5] == b"%PDF-":
        texto = extract_text(io.BytesIO(contenido))
        texto = _recortar_encabezado(_limpiar(texto))
        return texto[:largo] if texto else None
    # si es HTML, quitar tags y quedarse con el texto
    if "html" in ct:
        from lxml import html as H
        texto = _recortar_encabezado(_limpiar(" ".join(H.fromstring(contenido).itertext())))
        return texto[:largo] if texto else None
    return None


def run(dsn, limite, rehacer=False):
    import psycopg2
    conn = psycopg2.connect(dsn)
    cur = conn.cursor()
    cond = "" if rehacer else "AND resumen IS NULL"
    cur.execute(
        f"""SELECT id, url FROM noticia
             WHERE categoria='empresa' AND url IS NOT NULL {cond}
             ORDER BY fecha DESC LIMIT %s""",
        (limite,),
    )
    filas = cur.fetchall()
    if not filas:
        print("No hay hechos para procesar.")
        return
    session = sesion_cmf()
    ok = vacios = errores = 0
    for nid, url in filas:
        try:
            resumen = extraer_resumen(session, url)
            if resumen:
                cur.execute("UPDATE noticia SET resumen=%s WHERE id=%s", (resumen, nid))
                conn.commit()
                ok += 1
                print(f"  ✓ {nid}: {resumen[:70]}…")
            else:
                vacios += 1
                print(f"  — {nid}: sin texto (¿escaneado?)")
        except Exception as e:
            errores += 1
            print(f"  ✗ {nid}: {str(e)[:60]}")
    conn.close()
    print(f"\nResúmenes: {ok} ok · {vacios} sin texto · {errores} errores")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Extrae resúmenes de PDFs de hechos esenciales")
    ap.add_argument("--dsn")
    ap.add_argument("--print", dest="url", help="probar un documento e imprimir")
    ap.add_argument("--limite", type=int, default=50)
    ap.add_argument("--rehacer", action="store_true", help="reprocesa también los que ya tienen resumen")
    args = ap.parse_args()

    if args.url:
        s = sesion_cmf()
        resumen = extraer_resumen(s, args.url)
        print(resumen or "(sin texto extraíble — probablemente un PDF escaneado)")
    elif args.dsn:
        run(args.dsn, args.limite, args.rehacer)
    else:
        ap.error("usa --dsn para poblar, o --print URL para probar")
