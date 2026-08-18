#!/usr/bin/env bash
# Ingesta mensual de valores de bancos (API CMF Bancos).
# La API key se lee de services/ingesta/.env.bancos (chmod 600), NUNCA del repo.
set -euo pipefail

RAIZ="/home/zakiumy/Escritorio/proyectos/ZKBusiness"
cd "$RAIZ"
export TZ=America/Santiago
DSN="postgresql://zkb:zkb@localhost:5432/zkb"

# cargar la API key (CMF_API_KEY=...) desde archivo protegido
if [ -f "$RAIZ/services/ingesta/.env.bancos" ]; then
  set -a; source "$RAIZ/services/ingesta/.env.bancos"; set +a
fi
if [ -z "${CMF_API_KEY:-}" ]; then
  echo "$(date '+%F %T') ERROR: falta CMF_API_KEY (revisa services/ingesta/.env.bancos)" >&2
  exit 1
fi

LOGDIR="$RAIZ/logs/ingesta"; mkdir -p "$LOGDIR"
PY="$RAIZ/services/ingesta/.venv/bin/python"

# sin --anio/--mes -> toma el mes anterior por defecto
"$PY" services/ingesta/bancos.py --dsn "$DSN" >> "$LOGDIR/bancos.log" 2>&1
