"""
Loader del catálogo compartido (catalogo_zkb.json).
Fuente única de verdad: reemplaza el dict inline CATALOGO_QNAMES del spike.

Uso en el spike / ingesta:
    from catalogo import CATALOGO_QNAMES, CLAVES_ESPERADAS, catalogo
"""
import json
from pathlib import Path

_JSON = Path(__file__).with_name("catalogo_zkb.json")

with _JSON.open(encoding="utf-8") as f:
    catalogo = json.load(f)

# Mapa qname -> clave canónica (a partir de primitivos y subtotales con qnames).
CATALOGO_QNAMES = {}
for grupo in ("primitivos", "subtotales"):
    for c in catalogo[grupo]:
        for q in c.get("qnames", []):
            CATALOGO_QNAMES[q] = c["clave"]

# Claves que pueden resolverse desde el XBRL (para el reporte de cobertura).
CLAVES_ESPERADAS = sorted(set(CATALOGO_QNAMES.values()))

# Índices útiles.
PRIMITIVOS = {c["clave"]: c for c in catalogo["primitivos"]}
SUBTOTALES = {c["clave"]: c for c in catalogo["subtotales"]}
INDICADORES = {c["clave"]: c for c in catalogo["indicadores"]}


def indicadores_disponibles(claves_presentes):
    """
    Dado el conjunto de claves resueltas para una empresa/período, devuelve
    qué indicadores son calculables (todas sus dependencias presentes) y
    cuáles quedan N/A. La disponibilidad se propaga por el grafo `requiere`.
    """
    # Punto fijo sobre subtotales + indicadores: un concepto queda resuelto si
    # todas sus dependencias `requiere` están resueltas. Así se propagan también
    # las dependencias indicador->indicador (ej. dias_inventario <- rotacion).
    resueltas = set(claves_presentes)
    derivables = catalogo["subtotales"] + catalogo["indicadores"]
    cambio = True
    while cambio:
        cambio = False
        for c in derivables:
            if c["clave"] in resueltas:
                continue
            if c["requiere"] and all(r in resueltas for r in c["requiere"]):
                resueltas.add(c["clave"]); cambio = True

    disponibles, na = [], {}
    for i in catalogo["indicadores"]:
        falta = [r for r in i["requiere"] if r not in resueltas]
        if falta:
            na[i["clave"]] = falta
        else:
            disponibles.append(i["clave"])
    return {"disponibles": sorted(disponibles), "na": na}


if __name__ == "__main__":
    print(f"qnames mapeados: {len(CATALOGO_QNAMES)}")
    print(f"claves esperables: {len(CLAVES_ESPERADAS)}")
