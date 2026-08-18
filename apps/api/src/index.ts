import 'reflect-metadata';
import express from 'express';
import { AppDataSource } from './data-source';
import { empresasRouter } from './routes/empresas';
import { reportesRouter } from './routes/reportes';
import { authRouter } from './routes/auth';
import { meRouter } from './routes/me';
import { catalogoRouter } from './routes/catalogo';
import { resumenRouter } from './routes/resumen';
import { juegoRouter } from './routes/juego';
import { noticiasRouter } from './routes/noticias';
import { puntajeRouter } from './routes/puntaje';
import { historiaRouter } from './routes/historia';
import { misionesRouter } from './routes/misiones';
import { eventosRouter } from './routes/eventos';
import { impulsosRouter } from './routes/impulsos';
import { iconosRouter } from './routes/iconos';
import { iniciarScheduler } from './scheduler';

async function main() {
  await AppDataSource.initialize();

  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => res.json({ ok: true }));
  app.use('/auth', authRouter);
  app.use('/me', meRouter);
  app.use('/empresas', empresasRouter);
  app.use('/reportes', reportesRouter);
  app.use('/catalogo', catalogoRouter);
  app.use('/resumen', resumenRouter);
  app.use('/juego', juegoRouter);
  app.use('/noticias', noticiasRouter);
  app.use('/puntaje', puntajeRouter);
  app.use('/historia', historiaRouter);
  app.use('/misiones', misionesRouter);
  app.use('/eventos', eventosRouter);
  app.use('/impulsos', impulsosRouter);
  app.use('/iconos', iconosRouter);

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, () => {
    console.log(`ZKB API escuchando en http://localhost:${port}`);
  });

  // ciclos programados (rondas de impulsos, bono semanal). Desactivable con SCHEDULER=off.
  if (process.env.SCHEDULER !== 'off') iniciarScheduler();
}

main().catch((err) => {
  console.error('Fallo al iniciar la API:', err);
  process.exit(1);
});
