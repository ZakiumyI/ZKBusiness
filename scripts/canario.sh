#!/usr/bin/env bash
# Canario de datos frescos: avisa si los precios dejaron de actualizarse.
# Uso: canario.sh [max_dias]      (umbral en días; default 3, cubre fin de semana)
# Sale con código 0 si los datos están frescos, 1 si están viejos o faltan.
set -euo pipefail

RAIZ="/home/zakiumy/Escritorio/proyectos/ZKBusiness"
DSN="${ZKB_DSN:-postgresql://zkb:zkb@localhost:5432/zkb}"
MAX_DIAS="${1:-${ZKB_CANARIO_DIAS:-3}}"

LOGDIR="$RAIZ/logs"; mkdir -p "$LOGDIR"
LOG="$LOGDIR/canario.log"
TS="$(date '+%F %T %Z')"

q() { psql "$DSN" -tAc "$1" 2>/dev/null | tr -d '[:space:]'; }

ULTIMA="$(q "SELECT COALESCE(max(fecha)::text,'') FROM precio")"
if [ -z "$ULTIMA" ]; then
  echo "$TS  ALERTA: no hay precios en la base" | tee -a "$LOG" >&2
  [ -n "${ZKB_ALERT_CMD:-}" ] && eval "$ZKB_ALERT_CMD" || true
  exit 1
fi

DIAS="$(q "SELECT CURRENT_DATE - max(fecha) FROM precio")"
NEMP="$(q "SELECT count(*) FROM precio WHERE fecha=(SELECT max(fecha) FROM precio)")"
MSG="último precio: $ULTIMA (${DIAS}d atrás) · ${NEMP} empresas"

if [ "${DIAS:-999}" -gt "$MAX_DIAS" ]; then
  echo "$TS  ALERTA: precios desactualizados — $MSG (umbral ${MAX_DIAS}d)" | tee -a "$LOG" >&2
  # hook opcional de alerta (ej: ZKB_ALERT_CMD='notify-send "ZKB" "sin precios"')
  [ -n "${ZKB_ALERT_CMD:-}" ] && eval "$ZKB_ALERT_CMD" || true
  exit 1
fi

# en éxito: solo al log (sin stdout), para que cron NO envíe correo diario
echo "$TS  OK: $MSG" >> "$LOG"
exit 0
