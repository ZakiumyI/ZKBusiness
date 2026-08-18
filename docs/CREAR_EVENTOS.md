# Crear eventos (temporadas) reales

Los eventos ya no se siembran a mano: hay endpoints de administración.

## 1. Habilitar admin

En el entorno de la API, define los correos admin (separados por coma):

```bash
# apps/api/.env
ADMIN_EMAIL=zaki@zkb.cl
```

Sin `ADMIN_EMAIL`, nadie es admin y los endpoints responden 403.

## 2. Ver empresas por volatilidad (para elegir las que se mueven)

```
GET /eventos/volatilidad?dias=30&limite=15
```

Devuelve, ordenadas de mayor a menor volatilidad (desv. est. de retornos diarios en la ventana):
`{ rut, razonSocial, sector, volatilidad, variacion, puntos }`.

Útil para T2/T3: elige empresas con movimiento real para que la temporada sea interesante.

## 3. Crear el evento

```
POST /eventos/admin/crear
```

Cuerpo (JSON). Campos comunes: `tipo` (1/2/3), `nombre`, `fecha_inicio`, `fecha_cierre`,
`fecha_resultados` (deben cumplir inicio ≤ cierre ≤ resultados), y opcionales `descripcion`,
`historia`, `clave` (si no, se genera del nombre).

**Selección de empresas** (T2/T3): `empresas: [rut, ...]` explícito, **o** `auto: { n, dias }`
para tomar automáticamente las `n` más volátiles de los últimos `dias`.

Config por tipo:
- **T1 (Inversión temporal):** `monto_inicial` (def. 1.000.000), `aporte_semanal` (def. 0),
  `acciones: [{rut, cantidad}]` (cartera inicial, opcional).
- **T2 (Adivinación):** `empresas`/`auto` (≥2), `con_magnitud` (def. true).
- **T3 (Predicción):** `empresas`/`auto` (≥1), `indicadores` (def. `['activos','utilidad','patrimonio']`).

### Ejemplos

T2 con las 4 empresas más volátiles del último mes:
```bash
curl -X POST http://localhost:3000/api/eventos/admin/crear \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"tipo":2,"nombre":"Temporada de Adivinación · Agosto",
       "fecha_inicio":"2026-08-11","fecha_cierre":"2026-08-25","fecha_resultados":"2026-08-27",
       "auto":{"n":4,"dias":30}}'
```

T1 con capital y aporte semanal:
```bash
curl -X POST http://localhost:3000/api/eventos/admin/crear \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"tipo":1,"nombre":"Temporada de Inversión · Agosto",
       "fecha_inicio":"2026-08-11","fecha_cierre":"2026-09-11","fecha_resultados":"2026-09-13",
       "monto_inicial":1000000,"aporte_semanal":50000}'
```

Un evento se archiva (desaparece de la lista) **7 días después de su cierre**.

## 4. Creación automática (scheduler)

Además del endpoint manual, el scheduler crea temporadas solo:

- **T2 (Adivinación)** → los días **1 y 15 de cada mes** a las 06:00. Toma las 6
  empresas más volátiles de los últimos 30 días. Ventana: 14 días (resultados +2).
  Idempotente: no crea dos el mismo día.
- **T3 (Predicción)** → revisado **a diario** (06:30). Abre la temporada **~1 mes
  antes** de cada ventana trimestral de estados y una sola vez por ventana/año
  (clave `pred_<año>_<q>`). Empresas: las 12 con reportes más recientes.
  Ventanas por defecto (mes-día en que suelen salir los estados), ajustables en
  `VENTANAS_T3` dentro de `routes/eventos.ts`:
  - Estados anuales: ~01-03
  - 1er trimestre: ~30-05
  - 2º trimestre: ~29-08
  - 3er trimestre: ~29-11

  El evento T3 abre en `salida − 30 días`, cierra en la fecha de la ventana, y
  publica resultados 7 días después (para dar tiempo a que la ingesta CMF traiga
  los estados nuevos).

El endpoint manual sigue disponible para crear cualquier evento cuando quieras.
