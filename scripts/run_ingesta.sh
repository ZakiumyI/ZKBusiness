#!/usr/bin/env bash
# Ejecuta un worker de ingesta de ZKB con el entorno correcto y logging.
# Uso: run_ingesta.sh <worker_sin_.py> [args extra...]
#   ej: run_ingesta.sh precios
#       run_ingesta.sh precios --backfill 5
set -euo pipefail

# --- Ajusta estas dos líneas si cambia el proyecto o la base ---
RAIZ="/home/zakiumy/Escritorio/proyectos/ZKBusiness"
DSN="postgresql://zkb:zkb@localhost:5432/zkb"

INGESTA="$RAIZ/services/ingesta"
LOGDIR="$RAIZ/logs/ingesta"
VENV="$INGESTA/.venv"
mkdir -p "$LOGDIR"

export TZ="America/Santiago"
export PYTHONPATH="$RAIZ/packages/catalogo"

if [ -f "$VENV/bin/activate" ]; then
  # shellcheck disable=SC1091
  source "$VENV/bin/activate"
else
  echo "ERROR: no se encontró el venv en $VENV" >&2
  exit 1
fi

WORKER="${1:?falta el nombre del worker}"; shift || true

exec >> "$LOGDIR/${WORKER}.log" 2>&1
echo "===== $(date '+%F %T %Z') :: ${WORKER} $* ====="

cd "$INGESTA"
python "${WORKER}.py" --dsn "$DSN" "$@"    # el DSN va a todos; args extra al final
echo "----- fin (rc=$?) -----"
