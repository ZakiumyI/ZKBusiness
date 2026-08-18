# ZKBusiness — Mapa de minijuegos

Dos familias: **Temporadas (T)** rotativas y **Fijos (F)** permanentes.

## Temporadas — rotativas (tabla `evento`, columna `tipo`)

| Código | Nombre               | `evento.tipo` | Mecánica |
|--------|----------------------|:-------------:|----------|
| **T1** | Inversión (temporal) | `1`           | Simulador sobre una cartera temporal sembrada desde `config` (monto inicial + acciones + aporte semanal). Modal de contexto, historia inmersiva, congelamiento al cierre. Resultados por **capital final**; reparte INVERSOR (podio) + HABILIDAD (rendimiento con signo). |
| **T2** | Adivinación          | `2`           | Ordenar empresas (drag-and-drop) de la que más sube a la que más baja + magnitud por empresa (%/$ · sube/mantiene/baja). Se compara **inicio → fecha objetivo**. Puntaje por orden + cercanía de magnitud + **bonus de perfección**. Ligas: "expertos de la temporada" (orden perfecto) y "expertos en una empresa". |
| **T3** | Predicción           | `3`           | Antes de los estados contables, marcar **SUBE/BAJA** por indicador (solo los que la empresa reporta). Se compara el estado nuevo vs. el anterior. Puntaje por aciertos + **bonus de perfección**. |

- Ciclo de vida (derivado de fechas): `proximo → en_curso → cerrado → finalizado`.
- Config por tipo en `config` (JSONB). Catálogos idempotentes en `infra/eventos_catalogo.sql`.
- Todas reparten al **ranking global** (INVERSOR + HABILIDAD) de forma idempotente al finalizar.

## Fijos — permanentes (sistemas aparte)

| Código | Nombre              | Rutas / tablas | Notas |
|--------|---------------------|----------------|-------|
| **F1** | Simulador (fijo)    | `/juego`, `cartera.tipo='principal'` | La cartera de siempre del usuario. Base del motor que T1 reutiliza. |
| **F2** | Impulsos            | `/impulsos`, `impulso_*` | Apuesta diaria SUBE/BAJA con moneda propia (IMPULSOS). Bono semanal +10 (lunes 2am). Ranking doble (histórico = máximo alcanzado; actual = saldo). Gráfico de progreso. Aporta INVERSOR/HABILIDAD por acierto/fallo. |

## Notas de implementación

- **La numeración T1/T2/T3 coincide con `evento.tipo`** (1/2/3). F1/F2 NO son eventos.
- Ciclos horarios (rondas de Impulsos 23:00/05:00, bono lunes 2am, resets semanales) hoy corren de forma **perezosa por día/semana**, no con un scheduler. Producción: desplegar con `TZ=America/Santiago`.
- Rankings globales: por Nivel (INVERSOR) y Habilidad. Impulsos tiene además su ranking propio (histórico/actual).
