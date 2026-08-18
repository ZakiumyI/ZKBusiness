# Producción: zona horaria y scheduler

## Zona horaria (crítico)

La API debe correr con la zona de Chile para que "hoy" y "esta semana" se
calculen bien (antes había mezcla UTC/local que fallaba cerca de medianoche):

```bash
# apps/api/.env  (o variable de entorno del proceso/servicio)
TZ=America/Santiago
```

Todas las fechas internas salen ahora de `apps/api/src/fechas.ts`
(`hoyISO`, `lunesSemana`), que usan la hora local del proceso.

## Scheduler (node-cron)

Se agregó `apps/api/src/scheduler.ts`, que se inicia solo al arrancar la API.
Tareas (en horario `America/Santiago`):

| Cron            | Hora Chile     | Tarea |
|-----------------|----------------|-------|
| `0 5 * * *`     | 05:00 diario   | Resuelve la ronda de Impulsos anterior y abre la del día. |
| `0 2 * * 1`     | 02:00 lunes    | Otorga el bono semanal (+10) a todos los jugadores. |

- Las apuestas de Impulsos cierran a las **23:00** (validado en el endpoint).
- El reset de misiones sigue siendo perezoso (al primer acceso del usuario tras el corte).
- Desactivar el scheduler (p. ej. en un worker aparte o en dev): `SCHEDULER=off`.
- Idempotencia: si un día no corre el cron (caída), la lógica perezosa al primer
  acceso resuelve/otorga igual, así que no se pierde nada.

## Dependencia nueva

```bash
cd apps/api && npm install node-cron
```
