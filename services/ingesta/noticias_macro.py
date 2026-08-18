#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Worker de noticias macro (RSS / Atom)
============================================================================
Baja titulares de prensa económica (nacional e internacional) desde feeds
RSS/Atom y los guarda como noticias de categoría 'nacional' / 'internacional'
(empresa_id NULL). El feed redirige a la fuente; guardamos titular + resumen
corto + link, nunca el artículo completo.

⚠️  Las URLs de los feeds cambian y algunos exigen verificación. Antes de
    poblar, prueba cada uno:
        python3 noticias_macro.py --print "https://.../feed.rss"
    Ajusta la lista FEEDS de abajo con los que funcionen en tu región.

Uso:
  python3 noticias_macro.py --print "https://www.biobiochile.cl/lista/canales/economia.rss"
  python3 noticias_macro.py --dsn "postgresql://zkb:zkb@localhost:5432/zkb"

Dependencias: requests, lxml, psycopg2-binary
============================================================================
"""
import argparse
import re
import time
from email.utils import parsedate_to_datetime
from datetime import datetime, date
from urllib.parse import urljoin

import requests
from lxml import etree, html as lxml_html

# UA de navegador real: muchos sitios (Cloudflare, etc.) rechazan clientes
# que no parezcan un navegador. Un lector de feeds legítimo hace esto.
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
HEADERS = {
    "User-Agent": UA,
    "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html, */*",
    "Accept-Language": "es-CL,es;q=0.9,en;q=0.8",
}


def nueva_sesion():
    s = requests.Session()
    s.headers.update(HEADERS)
    return s


def descubrir(session, url):
    """Busca en el HTML de una página los <link> de feeds RSS/Atom."""
    r = session.get(url, timeout=40)
    r.raise_for_status()
    doc = lxml_html.fromstring(r.content)
    feeds = []
    for link in doc.xpath('//link[@rel="alternate"]'):
        tipo = (link.get('type') or '').lower()
        if 'rss' in tipo or 'atom' in tipo or 'xml' in tipo:
            href = link.get('href')
            if href:
                feeds.append((link.get('title') or '(sin título)', urljoin(url, href)))
    return feeds


# rutas típicas donde vive un feed aunque el sitio no lo declare
RUTAS_TIPICAS = ["feed/", "rss", "rss.xml", "index.xml", "feed", "feed/rss/", "rss/", "?feed=rss2"]


def sondear_rutas(session, url):
    """Prueba rutas típicas y devuelve las que responden con un feed válido."""
    from urllib.parse import urlparse
    pu = urlparse(url)
    origen = f"{pu.scheme}://{pu.netloc}/"
    base_ruta = url if url.endswith("/") else url + "/"
    candidatos = []
    for base in dict.fromkeys([base_ruta, origen]):
        for r in RUTAS_TIPICAS:
            candidatos.append(urljoin(base, r))
    candidatos = list(dict.fromkeys(candidatos))
    encontrados = []
    for c in candidatos:
        try:
            rr = session.get(c, timeout=20)
            if rr.status_code != 200:
                continue
            items = parsear_feed(rr.content)
            if items:
                encontrados.append((c, len(items)))
        except Exception:
            continue
    return encontrados

# Lista editable. categoria: 'nacional' | 'internacional'. VERIFICA cada uno
# con --print antes de confiar en él; reemplaza los que no respondan.
FEEDS = [
    # --- Nacional: sección económica (URL) + filtro de relevancia (contenido) ---
    {"nombre": "La Tercera (Pulso)", "categoria": "nacional",
     "url": "https://www.latercera.com/rss", "filtro": ["/pulso/"], "solo_relevantes": True},
    {"nombre": "BioBioChile Economía", "categoria": "nacional",
     "url": "https://feeds.feedburner.com/radiobiobio/NNeJ", "filtro": ["/economia/"], "solo_relevantes": True},
    # --- Internacional ---
    # Economy y Finance ya vienen curados: confiamos, sin filtro de palabras.
    {"nombre": "CNBC Economy", "categoria": "internacional",
     "url": "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258"},
    {"nombre": "CNBC Finance", "categoria": "internacional",
     "url": "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664"},
    # World trae geopolítica general: lo filtramos a lo que toque mercados.
    {"nombre": "CNBC World", "categoria": "internacional",
     "url": "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100727362",
     "solo_relevantes": True},
]


def _texto(elem, *nombres):
    """Primer texto no vacío entre varios nombres de tag (sin namespace)."""
    for n in nombres:
        for hijo in elem:
            if etree.QName(hijo).localname == n and (hijo.text or "").strip():
                return hijo.text.strip()
    return ""


def _link(elem):
    # RSS: <link>texto</link> ; Atom: <link href="..."/>
    for hijo in elem:
        if etree.QName(hijo).localname == "link":
            if hijo.text and hijo.text.strip():
                return hijo.text.strip()
            href = hijo.get("href")
            if href:
                return href.strip()
    return ""


_IMG_EXT = (".jpg", ".jpeg", ".png", ".webp", ".gif")


def _imagen(elem, html_desc):
    """Imagen del item: media:content / media:thumbnail / enclosure, o el
    primer <img> del resumen HTML."""
    for hijo in elem.iter():
        ln = etree.QName(hijo).localname
        if ln in ("content", "thumbnail", "enclosure"):
            u = hijo.get("url")
            if not u:
                continue
            tipo = (hijo.get("type") or hijo.get("medium") or "").lower()
            if "image" in tipo or ln == "thumbnail" or u.lower().split("?")[0].endswith(_IMG_EXT):
                return u
    m = re.search(r'<img[^>]+src=["\']([^"\']+)["\']', html_desc or "")
    return m.group(1) if m else None


def _fecha(elem):
    crudo = _texto(elem, "pubDate", "published", "updated", "date")
    if not crudo:
        return date.today().isoformat()
    try:
        return parsedate_to_datetime(crudo).date().isoformat()  # RFC822
    except Exception:
        pass
    try:
        return datetime.fromisoformat(crudo.replace("Z", "+00:00")).date().isoformat()  # ISO/Atom
    except Exception:
        return date.today().isoformat()


def parsear_feed(xml_bytes):
    root = etree.fromstring(xml_bytes)
    items = []
    for elem in root.iter():
        if etree.QName(elem).localname in ("item", "entry"):
            titulo = _texto(elem, "title")
            url = _link(elem)
            if not titulo or not url:
                continue
            resumen_html = _texto(elem, "description", "summary", "content")
            imagen = _imagen(elem, resumen_html)
            resumen = " ".join(etree.fromstring(f"<x>{resumen_html}</x>").itertext()) if "<" in resumen_html else resumen_html
            items.append({
                "titulo": titulo[:300],
                "url": url,
                "fecha": _fecha(elem),
                "resumen": (resumen or "").strip()[:400] or None,
                "imagen": imagen,
            })
    return items


def bajar(session, url):
    r = session.get(url, timeout=40)
    r.raise_for_status()
    return parsear_feed(r.content)


def guardar(conn, fuente, categoria, items):
    cur = conn.cursor()
    n = 0
    for it in items:
        # dedup manual por url dentro de noticias macro
        cur.execute("SELECT 1 FROM noticia WHERE url=%s AND categoria<>'empresa'", (it["url"],))
        if cur.fetchone():
            continue
        cur.execute(
            """INSERT INTO noticia (empresa_id, fuente, categoria, fecha, titulo, resumen, imagen, url)
               VALUES (NULL,%s,%s,%s,%s,%s,%s,%s)""",
            (fuente, categoria, it["fecha"], it["titulo"], it["resumen"], it.get("imagen"), it["url"]),
        )
        n += 1
    conn.commit()
    return n


def _pasa_filtro(url, filtro):
    if not filtro:
        return True
    if isinstance(filtro, str):
        filtro = [filtro]
    return any(f in url for f in filtro)


# Términos de mercado (ES + EN). \b evita falsos positivos (p.ej. "acción" no
# matchea "reacción"). Edita esta lista para ajustar qué se considera relevante.
_TERMINOS = [
    r"bolsa", r"acciones?", r"ipsa", r"d[oó]lar(es)?", r"cobre", r"litio",
    r"tasas?", r"inflaci[oó]n", r"ipc", r"imacec", r"pib", r"utilidad(es)?",
    r"ganancias", r"resultados", r"dividendos?", r"mercados?", r"inversi[oó]n",
    r"inversionistas", r"econom[ií]a", r"econ[oó]mic[oa]s?", r"fiscal", r"deuda",
    r"bonos?", r"cmf", r"afp", r"exportaciones", r"importaciones", r"aranceles?",
    r"recesi[oó]n", r"d[eé]ficit", r"super[aá]vit", r"banco central", r"petr[oó]leo",
    r"commodities", r"wall street", r"nasdaq", r"gdp", r"stocks?", r"markets?",
    r"shares", r"fed", r"earnings", r"rates?", r"treasury", r"yield", r"recession",
    r"tariffs?", r"copper", r"investors?", r"dollar", r"economy", r"economic",
]
_RE_RELEVANTE = re.compile(r"\b(" + "|".join(_TERMINOS) + r")\b", re.IGNORECASE)


def _es_relevante(item):
    texto = f"{item['titulo']} {item.get('resumen') or ''}"
    return bool(_RE_RELEVANTE.search(texto))


def run(dsn):
    import psycopg2
    conn = psycopg2.connect(dsn)
    session = nueva_sesion()
    total = 0
    for feed in FEEDS:
        try:
            items = bajar(session, feed["url"])
            items = [it for it in items if _pasa_filtro(it["url"], feed.get("filtro"))]
            if feed.get("solo_relevantes"):
                items = [it for it in items if _es_relevante(it)]
            nuevos = guardar(conn, feed["nombre"], feed["categoria"], items)
            total += nuevos
            print(f"  ✓ {feed['nombre']}: {len(items)} items relevantes ({nuevos} nuevos)")
        except Exception as e:
            print(f"  ✗ {feed['nombre']}: {str(e)[:70]}")
        time.sleep(1)
    conn.close()
    print(f"\nTotal noticias macro nuevas: {total}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Noticias macro RSS/Atom -> noticia")
    ap.add_argument("--dsn")
    ap.add_argument("--print", dest="url", help="probar un feed e imprimir (no toca la base)")
    ap.add_argument("--discover", dest="sitio", help="buscar la URL del feed en una página web")
    args = ap.parse_args()

    if args.sitio:
        s = nueva_sesion()
        try:
            feeds = descubrir(s, args.sitio)
        except requests.exceptions.HTTPError as e:
            print(f"Error {e.response.status_code} al abrir la página.")
            feeds = []
        if feeds:
            print(f"Feeds declarados en {args.sitio}:\n")
            for titulo, url in feeds:
                print(f"  {titulo}\n    {url}\n")
        else:
            print("No hay feeds declarados. Sondeando rutas típicas…\n")
            hallados = sondear_rutas(s, args.sitio)
            if hallados:
                for url, n in hallados:
                    print(f"  ✓ {url}  ({n} items)")
            else:
                print("  Nada. Este sitio probablemente no expone RSS accesible.")
    elif args.url:
        s = nueva_sesion()
        try:
            items = bajar(s, args.url)
        except requests.exceptions.HTTPError as e:
            print(f"Error {e.response.status_code}: el feed rechazó la petición o no existe.")
            raise SystemExit(1)
        print(f"{len(items)} items:\n")
        for it in items[:12]:
            print(f"{it['fecha']}  {it['titulo'][:70]}")
            if it["resumen"]:
                print(f"           {it['resumen'][:90]}")
            print(f"           {it['url']}")
    elif args.dsn:
        run(args.dsn)
    else:
        ap.error("usa --dsn para poblar, --print URL para probar un feed, o --discover URL para buscarlo")
