#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Worker de hechos esenciales (CMF)
============================================================================
Por cada empresa (RUT), consulta sus Hechos Esenciales en la CMF y los guarda
como "noticias": fecha, materia y link al documento oficial.

La CMF está detrás de un WAF (FortiWeb): la tabla NO viene en el GET, se obtiene
con un POST del formulario reusando la cookie de sesión. Flujo:
  1. GET a la pestaña de hechos esenciales -> obtiene la cookie de sesión.
  2. POST del formulario (rango de fecha) con esa cookie -> devuelve la tabla.
  3. Parseo: cada fila es  fecha hora | n° documento | entidad | materia + link.

Esto es comportamiento de cliente normal (enviar el formulario con sesión),
no elude el firewall. Fuente oficial y gratuita.

Uso:
  # probar un RUT e imprimir (sin tocar la base):
  PYTHONPATH=../../packages/catalogo python3 noticias_cmf.py --rut 90749000 --print
  # poblar la base para todas las empresas cargadas:
  PYTHONPATH=../../packages/catalogo python3 noticias_cmf.py \
      --dsn "postgresql://zkb:zkb@localhost:5432/zkb" --dias 120

Dependencias: requests, lxml, psycopg2-binary
============================================================================
"""
import argparse
import datetime as dt
import re
import time
from urllib.parse import urljoin

import requests
from lxml import html as lxml_html

BASE = "https://www.cmfchile.cl"
ENTIDAD = BASE + "/institucional/mercados/entidad.php"
UA = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36")
PAUSA_SEG = 2.0


def url_pestania(rut: int) -> str:
    return (f"{ENTIDAD}?mercado=V&rut={rut}&tipoentidad=RVEMI"
            f"&vig=VI&control=svs&pestania=25")


def hechos_esenciales(session, rut: int, nombre: str, dias: int):
    """GET (cookie) + POST (formulario) -> [{fecha, materia, url}]."""
    url = url_pestania(rut)
    session.get(url, timeout=60)  # 1) cookie de sesión
    desde = dt.date.today() - dt.timedelta(days=dias)
    data = {
        "dd": f"{desde.day:02d}", "mm": f"{desde.month:02d}", "aa": str(desde.year),
        "dd2": "###", "mm2": "###", "aa2": "###",  # hasta = hoy
        "dias": "", "entidad": nombre, "rut": f"{rut} ", "formulario": "1",
    }
    r = session.post(url, data=data, timeout=60)  # 2) la tabla
    r.raise_for_status()
    return parsear(r.text, r.url)


def parsear(html_text: str, base_url: str):
    """Cada fila tiene 4 celdas: fecha-hora | n° documento | entidad | materia.
    Parseamos por <td> para tomar la materia limpia (última columna)."""
    doc = lxml_html.fromstring(html_text)
    vistos = set()
    out = []
    for tr in doc.xpath("//tr"):
        celdas = [" ".join(td.text_content().split()) for td in tr.xpath("./td")]
        if len(celdas) < 4:
            continue
        mfecha = re.match(r"(\d{2})/(\d{2})/(\d{4})", celdas[0])
        mnum = re.search(r"\d{6,}", celdas[1])
        if not (mfecha and mnum):
            continue
        d, mth, y = mfecha.groups()
        fecha = f"{y}-{mth}-{d}"
        num = mnum.group(0)
        materia = celdas[-1].strip() or "Hecho esencial"
        enlaces = tr.xpath(".//a[@href]")
        url = urljoin(base_url, enlaces[0].get("href")) if enlaces else base_url
        if (num, fecha) in vistos:
            continue
        vistos.add((num, fecha))
        out.append({"fecha": fecha, "num": num, "materia": materia[:300], "url": url})
    return out


# --- persistencia --------------------------------------------------------
def empresa_id_por_rut(conn, rut):
    cur = conn.cursor()
    cur.execute("SELECT id, razon_social FROM empresa WHERE rut=%s", (rut,))
    return cur.fetchone()


def guardar(conn, empresa_id, hechos):
    cur = conn.cursor()
    n = 0
    for h in hechos:
        cur.execute(
            """INSERT INTO noticia (empresa_id, fuente, fecha, titulo, url)
               VALUES (%s,'CMF',%s,%s,%s)
               ON CONFLICT (empresa_id, fuente, url) DO NOTHING""",
            (empresa_id, h["fecha"], h["materia"], h["url"]),
        )
        n += cur.rowcount
    conn.commit()
    return n


def run(dsn, dias):
    import psycopg2
    from empresas import EMPRESAS
    conn = psycopg2.connect(dsn)
    session = requests.Session()
    session.headers.update({"User-Agent": UA})
    total = 0
    for rut, (nombre, _sector, _ticker) in EMPRESAS.items():
        fila = empresa_id_por_rut(conn, rut)
        if not fila:
            print(f"  · {nombre}: no está en empresa, saltando")
            continue
        eid, razon = fila
        try:
            hechos = hechos_esenciales(session, rut, razon, dias)
            nuevos = guardar(conn, eid, hechos)
            total += nuevos
            print(f"  ✓ {nombre}: {len(hechos)} hechos ({nuevos} nuevos)")
        except Exception as e:
            print(f"  ✗ {nombre}: {str(e)[:70]}")
        time.sleep(PAUSA_SEG)
    conn.close()
    print(f"\nTotal noticias nuevas: {total}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Hechos esenciales CMF -> noticias")
    ap.add_argument("--dsn")
    ap.add_argument("--rut", type=int)
    ap.add_argument("--nombre", default="", help="razón social para --rut (opcional)")
    ap.add_argument("--dias", type=int, default=120)
    ap.add_argument("--print", action="store_true", dest="solo_print")
    args = ap.parse_args()

    if args.rut and args.solo_print:
        nombre = args.nombre
        if not nombre:
            try:
                from empresas import NOMBRES_EMPRESAS
                nombre = NOMBRES_EMPRESAS.get(args.rut, "")
            except Exception:
                nombre = ""
        s = requests.Session(); s.headers.update({"User-Agent": UA})
        hechos = hechos_esenciales(s, args.rut, nombre, args.dias)
        print(f"{len(hechos)} hechos en los últimos {args.dias} días:\n")
        for h in hechos:
            print(f"{h['fecha']}  {h['materia'][:60]}")
            print(f"           {h['url']}")
    elif args.dsn:
        run(args.dsn, args.dias)
    else:
        ap.error("usa --dsn para poblar, o --rut N --print para probar")
