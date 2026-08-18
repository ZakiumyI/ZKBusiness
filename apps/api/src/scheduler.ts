import cron from 'node-cron';
import { jobRondasImpulsos, jobBonoSemanal } from './routes/impulsos';
import { jobCrearT1, jobCrearT2, jobCrearT3 } from './routes/eventos';

// El proceso debe correr con TZ=America/Santiago para que las fechas internas
// ("hoy", "esta semana") coincidan con el horario chileno. El scheduler además
// fija la zona en cada tarea para que disparen a la hora local correcta.
const TZ = 'America/Santiago';

export function iniciarScheduler(): void {
  // Impulsos: resolver la ronda anterior y abrir la del día. Todos los días 05:00.
  cron.schedule('0 5 * * *', async () => {
    try { await jobRondasImpulsos(); console.log('[cron] rondas de impulsos procesadas'); }
    catch (e) { console.error('[cron] error en rondas de impulsos:', e); }
  }, { timezone: TZ });

  // Bono semanal +10 a todos los jugadores. Lunes a las 02:00.
  cron.schedule('0 2 * * 1', async () => {
    try { const n = await jobBonoSemanal(); console.log(`[cron] bono semanal otorgado a ${n} jugadores`); }
    catch (e) { console.error('[cron] error en bono semanal:', e); }
  }, { timezone: TZ });

  // T2 (Adivinación): crear temporada los días 1 y 15 a las 06:00.
  cron.schedule('0 6 1,15 * *', async () => {
    try { const c = await jobCrearT2(); console.log(c ? `[cron] T2 creada: ${c}` : '[cron] T2: nada que crear'); }
    catch (e) { console.error('[cron] error creando T2:', e); }
  }, { timezone: TZ });

  // T3 (Predicción): revisar a diario si toca abrir la temporada (~1 mes antes de los estados).
  cron.schedule('30 6 * * *', async () => {
    try { const c = await jobCrearT3(); if (c) console.log(`[cron] T3 creada: ${c}`); }
    catch (e) { console.error('[cron] error creando T3:', e); }
  }, { timezone: TZ });

  // T1 (Inversión): 1 vez al mes (día 1 a las 06:15). Torneo mensual de inversión.
  cron.schedule('15 6 1 * *', async () => {
    try { const c = await jobCrearT1(); console.log(c ? `[cron] T1 creada: ${c}` : '[cron] T1: nada que crear'); }
    catch (e) { console.error('[cron] error creando T1:', e); }
  }, { timezone: TZ });

  console.log(`[cron] scheduler activo (TZ=${TZ})`);
}
