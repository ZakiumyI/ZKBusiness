#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Descargador de EEFF XBRL desde la CMF
============================================================================
La CMF NO expone un endpoint de descarga directa para emisores. La página de
cada empresa/período (entidad.php) lista el enlace "Estados financieros (XBRL)".
Estrategia robusta: cargar esa página y EXTRAER el enlace, en vez de construir
la URL del zip a mano (que depende de un rowid interno).

Flujo por (rut, año, mes):
  1. GET entidad.php con los parámetros del período.
  2. Parsear el HTML y ubicar el <a> de "Estados financieros (XBRL)".
  3. GET ese enlace -> guardar el zip como {rut}_{aa}{mm}_{tipo}.zip
     (nombre que loader.extraer_meta ya sabe leer).

Cortesía: User-Agent propio, pausa entre requests, reintentos con backoff, y
caché (si el zip ya está bajado, no se vuelve a pedir). Es dato público, pero
no se martilla el servidor.

⚠️  Un punto a confirmar UNA vez con DevTools: si la página del período exige
    el token `row` (rowid interno). Si tu institución lo requiere, captura la
    URL real de un período con DevTools y ajusta `url_entidad`. El resto del
    flujo (extraer el enlace del XBRL) no cambia.

Dependencias: requests, lxml
============================================================================
"""
import os
import time
from urllib.parse import urljoin

import requests
from lxml import html as lxml_html

BASE = "https://www.cmfchile.cl/institucional/mercados/entidad.php"
USER_AGENT = "ZKBusiness/0.1 (proyecto académico; contacto@ejemplo.cl)"
PAUSA_SEG = 2.0          # cortesía entre requests
REINTENTOS = 3


def url_entidad(rut: int, anio: int, mes: int, tipo: str = "C",
                tipoentidad: str = "RVEMI") -> str:
    """
    URL de la página de información financiera de una empresa/período.
      tipo:        'C' consolidado | 'I' individual
      tipoentidad: 'RVEMI' emisores de valores | 'RGEIN' entidades informantes
    """
    params = {
        "mercado": "V", "rut": rut, "grupo": "0", "tipoentidad": tipoentidad,
        "vig": "VI", "mm": f"{mes:02d}", "aa": anio, "tipo": tipo,
        "control": "svs", "tipo_norma": "IFRS", "pestania": "3",
    }
    q = "&".join(f"{k}={v}" for k, v in params.items())
    return f"{BASE}?{q}"


def link_xbrl(html_text: str, base_url: str):
    """Extrae la URL absoluta del enlace 'Estados financieros (XBRL)'."""
    doc = lxml_html.fromstring(html_text)
    for a in doc.xpath("//a[@href]"):
        txt = " ".join(a.text_content().split()).lower()
        if "xbrl" in txt and "estados financieros" in txt:
            return urljoin(base_url, a.get("href"))
    # fallback: cualquier enlace cuyo href apunte a un recurso XBRL
    for a in doc.xpath("//a[@href]"):
        if "xbrl" in a.get("href", "").lower():
            return urljoin(base_url, a.get("href"))
    return None


def _get(session, url, **kw):
    """GET con reintentos y backoff."""
    ultimo = None
    for intento in range(REINTENTOS):
        try:
            r = session.get(url, timeout=60, **kw)
            r.raise_for_status()
            return r
        except requests.RequestException as e:
            ultimo = e
            time.sleep(PAUSA_SEG * (intento + 1))
    raise ultimo


def _es_zip(path):
    try:
        with open(path, "rb") as f:
            return f.read(2) == b"PK"
    except OSError:
        return False


def descargar(rut: int, anio: int, mes: int, destino_dir: str,
              tipo: str = "C", tipoentidad: str = "RVEMI", session=None) -> str | None:
    """
    Baja el XBRL de (rut, anio, mes) a destino_dir. Devuelve la ruta, o None si
    la empresa no reporta ese período. Idempotente: si ya está, no lo re-baja.
    """
    os.makedirs(destino_dir, exist_ok=True)
    destino = os.path.join(destino_dir, f"{rut}_{anio}{mes:02d}_{tipo}.zip")
    if os.path.exists(destino) and _es_zip(destino):
        return destino  # caché

    propia = session is None
    if propia:
        session = requests.Session()
        session.headers["User-Agent"] = USER_AGENT
    try:
        pagina = url_entidad(rut, anio, mes, tipo, tipoentidad)
        r = _get(session, pagina)
        time.sleep(PAUSA_SEG)
        enlace = link_xbrl(r.text, pagina)
        if not enlace:
            return None  # no hay XBRL para ese período
        z = _get(session, enlace)
        if not z.content[:2] == b"PK":
            return None  # no vino un zip
        with open(destino, "wb") as f:
            f.write(z.content)
        return destino
    finally:
        if propia:
            session.close()


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description="Descargar un XBRL de la CMF")
    ap.add_argument("rut", type=int)
    ap.add_argument("anio", type=int)
    ap.add_argument("mes", type=int)
    ap.add_argument("--dir", default="./muestra")
    ap.add_argument("--tipo", default="C")
    args = ap.parse_args()
    ruta = descargar(args.rut, args.anio, args.mes, args.dir, tipo=args.tipo)
    print("Descargado:", ruta) if ruta else print("Sin XBRL para ese período.")
