# Catálogo de misiones — diseño

Tres tipos, cada uno en su JSON editable en `packages/catalogo/`.

## Permanentes (20) — `misiones_permanentes.json`
- 5 niveles cada una, **escalado grande** (ej. leer 2 → 5 → 15 → 50 → 200 noticias).
- Cada una otorga un **ícono** que sube de color (nivel 1→5) al completar sus niveles.
- Recompensa por nivel: exp 50/120/300/700/1500 · impulsos 20/50/120/300/700.
- Las 20: Informado (noticias), Trader (operaciones), Avaricioso (efectivo), Diversificado,
  Rey (ventas ganadoras), Fiel (días conectado), Jugador (Impulsos), Vidente (aciertos Impulsos),
  Observador (seguidas), Rentista (dividendos), Veterano (nivel), Maestro (habilidad),
  Competidor (eventos), Campeón (eventos ganados), Oráculo (predicciones T3),
  Adivino (adivinanzas T2), Millonario (cartera), Liquidador (ventas), Acumulador (compras),
  Imparable (racha Impulsos).

## Semanales (10) — `misiones_semanales.json`
- **Sin niveles.** Se renuevan cada semana. Recompensa chica cada una (exp 30 · impulsos 15).
- **Bono "Semana perfecta"**: completar TODAS da exp 400 · impulsos 250 · ícono especial.

## Temporada (por modo) — `misiones_temporada.json`
- 5 niveles, **escalado moderado** (no tan brusco como las permanentes).
- Recompensa por nivel: exp 40/80/150/280/500 · impulsos 15/35/70/140/280.
- Atadas al modo del evento: **T1** (Inversión), **T2** (Adivinación), **T3** (Predicción).

### Estado actual (faltan para llegar a 10 por modo)
- **T1 (6/10):** Activo, Rentable, Explorador, Comprador, Estratega, Capital.
- **T2 (4/10):** Presente, Adivino, Vidente, Preciso.
- **T3 (4/10):** Presente, Oráculo, Profeta, Analista.

Los modos T2 y T3 dan pocas métricas distintas para inventar (son juegos más acotados),
por eso quedan cortos. Aquí es donde tus ideas ayudan a completarlos.

## Métricas nuevas que aparecen (a habilitar al construir)
Además de las ya registradas: `efectivo_max`, `empresas_distintas`, `empresas_seguidas`,
`dividendos_cobrados`, `impulsos_jugadas`, `impulsos_aciertos`, `impulsos_racha`,
`compras`, `ventas`, `eventos_ganados`, `predicciones_acertadas`, `adivinanzas_correctas`,
`adivinanzas_perfectas`, `adivinanzas_magnitud`, `predicciones_perfectas`, `cartera_valor_max`,
`nivel_inversor`, `habilidad`. Se conectan al implementar el motor de misiones.

## Inventario completo de métricas (40)

El motor de misiones deberá medir estas 40 métricas. 8 ya se registran; 32 hay que habilitarlas.

**Ya se registran (8):** dias_conectado, habilidad, mejor_rendimiento, nivel_inversor,
noticias_leidas, operaciones, torneos, ventas_ganadoras.

**Por habilitar (32):**
- *Trading:* compras, ventas, empresas_distintas, empresas_seguidas, efectivo_max,
  cartera_valor_max, dividendos_cobrados, racha_ventas_ganadoras, eventos_ganados.
- *Impulsos:* impulsos_jugadas, impulsos_aciertos, impulsos_racha.
- *T2 (Adivinación):* adivinanzas_correctas, adivinanzas_perfectas, adivinanzas_magnitud,
  empresas_adivinadas, racha_t2, racha_perfectas_t2, podios_t2, puntaje_t2, temporadas_t2.
- *T3 (Predicción):* predicciones_acertadas, predicciones_perfectas, indicadores_acertados,
  racha_t3, racha_perfectas_t3, podios_t3, puntaje_t3, temporadas_t3.
- *T1 (Inversión):* podios_t1, puntaje_t1, temporadas_t1.

### Cómo se clasifican para implementar
- **Contadores acumulados** (suman con el tiempo): operaciones, compras, ventas, noticias_leidas,
  impulsos_jugadas/aciertos, dividendos_cobrados, adivinanzas/predicciones_acertadas, temporadas_*, puntaje_*.
- **Máximos alcanzados** (guardan el récord): efectivo_max, cartera_valor_max, mejor_rendimiento,
  nivel_inversor, habilidad, impulsos_racha, racha_*.
- **Conteos de distintos** (elementos únicos): empresas_distintas, empresas_seguidas,
  empresas_adivinadas, indicadores_acertados.
- **Eventos discretos** (posición final): podios_*, eventos_ganados.

Esta clasificación define cómo el motor mide cada una (incrementar, comparar máximo, set de únicos, o registrar al cierre del evento).
