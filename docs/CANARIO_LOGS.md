# Canario de datos frescos + rotación de logs

## Canario (`scripts/canario.sh`)

Avisa si los precios dejaron de actualizarse (Yahoo cae, cambia formato, etc.).

- Mira la fecha del último precio. Si es más vieja que el umbral (default **3 días**,
  que cubre el fin de semana sin falsas alarmas), alerta.
- Sale con código **1** si hay problema, **0** si todo bien.
- Escribe en `logs/canario.log` y manda la alerta por **stderr**.

Uso:
```bash
./scripts/canario.sh          # umbral 3 días
./scripts/canario.sh 5        # umbral 5 días (ej. si hay feriados)
```

### Cómo recibir la alerta

- **Por correo (cron):** agrega `MAILTO=tucorreo@dominio.cl` al inicio del crontab.
  Cron envía la salida de stderr cuando el canario falla (requiere un MTA configurado).
- **Notificación de escritorio:** exporta un hook, p. ej.
  `ZKB_ALERT_CMD='notify-send "ZKB" "precios sin actualizar"'`.
- **Webhook/Telegram/etc.:** pon el comando que quieras en `ZKB_ALERT_CMD`.

Ya viene en el crontab (`zkb_ingesta.crontab`): días hábiles 09:00.

## Rotación de logs (`scripts/zkb-ingesta.logrotate`)

Instala:
```bash
sudo cp scripts/zkb-ingesta.logrotate /etc/logrotate.d/zkb-ingesta
```
Rota semanal, guarda 8 semanas comprimidas, `copytruncate` (no rompe el append de los workers).
