#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Capa de lectura / cálculo de indicadores
============================================================================
Toma los HECHOS de un reporte (primitivos + subtotales ya en la base) y
calcula los INDICADORES aplicables con las fórmulas del catálogo compartido.

Los indicadores NO se guardan: se calculan aquí, al leer. Esto garantiza que:
  - si se corrige un hecho, todos los indicadores se recalculan solos;
  - cada empresa se mide con la MISMA fórmula (comparabilidad);
  - la aplicabilidad por arquetipo (N/A) sale del grafo `requiere`, no de
    reglas escritas a mano.

El campo `expresion` del catálogo es el mismo que puede evaluar la API en TS
(p. ej. con mathjs), así front y worker calculan idéntico.
============================================================================
"""
from decimal import Decimal

from catalogo import catalogo, indicadores_disponibles

_IND = {i["clave"]: i for i in catalogo["indicadores"]}


def cargar_hechos(conn, reporte_id):
    """{clave: Decimal} con los hechos (primitivos + subtotales) de un reporte."""
    with conn.cursor() as cur:
        cur.execute("SELECT concepto, valor FROM hecho WHERE reporte_id=%s", (reporte_id,))
        return {clave: valor for clave, valor in cur.fetchall()}


def calcular_indicadores(hechos, precios=None):
    """
    Calcula los indicadores calculables desde `hechos`.
    `precios` (opcional, Fase 2): dict con precio, acciones_en_circulacion,
    dividendo_por_accion para habilitar los ratios de valoración.

    Devuelve {"valores": {clave: Decimal}, "na": {clave: [motivo]}}.
    La aplicabilidad sale de indicadores_disponibles; el cálculo se hace por
    punto fijo para resolver dependencias indicador->indicador.
    """
    ns = dict(hechos)
    if precios:
        ns.update({k: Decimal(str(v)) for k, v in precios.items()})

    disp = indicadores_disponibles(set(ns))
    na = {k: v for k, v in disp["na"].items()}
    pendientes = list(disp["disponibles"])
    valores = {}

    cambio = True
    while cambio:
        cambio = False
        for clave in list(pendientes):
            ind = _IND[clave]
            if not all(d in ns for d in ind["requiere"]):
                continue
            try:
                v = eval(ind["expresion"], {"__builtins__": {}}, ns)  # fórmula propia del catálogo
            except Exception as e:
                na[clave] = [f"error de cálculo: {type(e).__name__}"]
                pendientes.remove(clave); cambio = True
                continue
            ns[clave] = v
            valores[clave] = v
            pendientes.remove(clave); cambio = True

    for clave in pendientes:  # quedaron trabados por dependencias no calculables
        na.setdefault(clave, ["dependencias no calculables"])
    return {"valores": valores, "na": na}


def analizar_reporte(conn, reporte_id, precios=None):
    """Atajo: carga hechos + calcula indicadores para un reporte."""
    return calcular_indicadores(cargar_hechos(conn, reporte_id), precios=precios)


def formatear(resultado, catalogo=catalogo):
    """Agrupa los indicadores por familia para presentación (raw -> str)."""
    fam = {}
    for i in catalogo["indicadores"]:
        c = i["clave"]
        if c in resultado["valores"]:
            fam.setdefault(i["familia"], []).append((i["nombre"], resultado["valores"][c]))
    return fam
