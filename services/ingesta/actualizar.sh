#!/usr/bin/env bash
# ============================================================================
# ZKBusiness — Actualización diaria de datos
# ============================================================================
# Corre todos los workers de ingesta en orden y deja un log con timestamps.
# Idempotente: seguro de correr las veces que quieras (los workers deduplican).
#
# Ajusta las rutas de arriba si tu proyecto está en otro lugar.
# ============================================================================
set -u

PROYECTO="$HOME/Escritorio/proyectos/ZKBusiness"
INGESTA="$PROYECTO/services/ingesta"
VENV="$INGESTA/.venv"
CATALOGO="$PROYECTO/packages/catalogo"
DSN="postgresql://zkb:zkb@localhost:5432/zkb"
LOG="$INGESTA/actualizacion.log"

cd "$INGESTA" || { echo "No existe $INGESTA"; exit 1; }
# shellcheck disable=SC1091
source "$VENV/bin/activate" || { echo "No se pudo activar el venv"; exit 1; }
export PYTHONPATH="$CATALOGO"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" >> "$LOG"; }
paso() { log "→ $1"; shift; "$@" >> "$LOG" 2>&1 && log "  ok" || log "  ⚠ falló (código $?)"; }

log "════════ inicio actualización ════════"

paso "precios"                 python3 precios.py        --dsn "$DSN"
paso "dividendos"              python3 dividendos.py     --dsn "$DSN"
paso "hechos esenciales (CMF)" python3 noticias_cmf.py   --dsn "$DSN"
paso "resúmenes de hechos"     python3 resumen_hechos.py --dsn "$DSN" --limite 100
paso "noticias de mercado"     python3 noticias_macro.py --dsn "$DSN"

log "════════ fin actualización ════════"
log ""
