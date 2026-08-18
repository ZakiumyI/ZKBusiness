import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { hoyISO, lunesSemana } from '../fechas';
import { ImpulsoRonda } from '../entities/ImpulsoRonda';
import { ImpulsoApuesta } from '../entities/ImpulsoApuesta';
import { ImpulsoSaldo } from '../entities/ImpulsoSaldo';
import { ImpulsoMovimiento } from '../entities/ImpulsoMovimiento';
import { Empresa } from '../entities/Empresa';
import { otorgarPuntos } from './puntaje';
import { authMiddleware, AuthedRequest } from '../auth';

export const impulsosRouter = Router();
impulsosRouter.use(authMiddleware);

// aporte de IMPULSOS al ranking global al resolver una apuesta
const IMP_EXP_ACIERTO = 5;   // INVERSOR por acertar
const IMP_EXP_JUGADA = 2;    // INVERSOR por participar (aunque falle)
const IMP_HAB = 3;           // HABILIDAD: +al acertar, −al fallar



// guarda el saldo actualizando el máximo histórico y registra el movimiento
async function persistirSaldo(s: ImpulsoSaldo): Promise<ImpulsoSaldo> {
  if (Number(s.saldo) > Number(s.maximo)) s.maximo = s.saldo;
  const guardado = await AppDataSource.getRepository(ImpulsoSaldo).save(s);
  const movRepo = AppDataSource.getRepository(ImpulsoMovimiento);
  await movRepo.save(movRepo.create({ usuarioId: s.usuarioId, saldo: s.saldo }));
  return guardado;
}

// crea la fila de saldo (1000) si no existe, registrando el punto inicial
async function crearOSaldo(uid: string): Promise<ImpulsoSaldo> {
  const repo = AppDataSource.getRepository(ImpulsoSaldo);
  let s = await repo.findOne({ where: { usuarioId: uid } });
  if (!s) {
    s = await repo.save(repo.create({ usuarioId: uid, saldo: '1000', maximo: '1000' }));
    const movRepo = AppDataSource.getRepository(ImpulsoMovimiento);
    await movRepo.save(movRepo.create({ usuarioId: uid, saldo: '1000' }));
  }
  return s;
}

// aplica el bono semanal (+10) si esta semana aún no lo recibió; dice si lo otorgó
async function aplicarBono(s: ImpulsoSaldo): Promise<{ s: ImpulsoSaldo; otorgado: boolean }> {
  const semana = lunesSemana(2);
  if (s.ultimoBono === semana) return { s, otorgado: false };
  s.saldo = String(Number(s.saldo) + 10);
  s.ultimoBono = semana;
  return { s: await persistirSaldo(s), otorgado: true };
}

// saldo con bono aplicado (para la mayoría de los usos)
async function saldoDe(uid: string): Promise<ImpulsoSaldo> {
  const s = await crearOSaldo(uid);
  return (await aplicarBono(s)).s;
}

// saldo + si el bono se acaba de otorgar (para notificar en la UI)
async function saldoDeConBono(uid: string): Promise<{ saldo: ImpulsoSaldo; bono: boolean }> {
  const s = await crearOSaldo(uid);
  const r = await aplicarBono(s);
  return { saldo: r.s, bono: r.otorgado };
}

// ronda del día: la crea con una empresa al azar (con precio reciente) si no existe
async function rondaDeHoy(): Promise<ImpulsoRonda | null> {
  const repo = AppDataSource.getRepository(ImpulsoRonda);
  const hoy = hoyISO();
  let ronda = await repo.findOne({ where: { fecha: hoy } });
  if (ronda) return ronda;
  // empresa al azar que tenga precio, con su último cierre como referencia
  const rows: Array<{ id: string; cierre: string }> = await AppDataSource.query(
    `SELECT e.id, p.cierre FROM empresa e
     JOIN LATERAL (SELECT cierre FROM precio WHERE empresa_id = e.id ORDER BY fecha DESC LIMIT 1) p ON true
     WHERE e.rut < 99000000
     ORDER BY random() LIMIT 1`,
  ).catch(() => []);
  const pick = rows[0];
  if (!pick) return null;
  ronda = await repo.save(repo.create({ fecha: hoy, empresaId: pick.id, precioRef: String(pick.cierre) }));
  return ronda;
}

// resuelve rondas pasadas que ya tengan un cierre nuevo, y liquida sus apuestas
async function resolverPendientes(): Promise<void> {
  const rondaRepo = AppDataSource.getRepository(ImpulsoRonda);
  const apRepo = AppDataSource.getRepository(ImpulsoApuesta);
  const saldoRepo = AppDataSource.getRepository(ImpulsoSaldo);
  const hoy = hoyISO();
  const pendientes = await rondaRepo.find({ where: { estado: 'abierta' } });
  for (const r of pendientes) {
    if (r.fecha >= hoy) continue; // la de hoy sigue abierta
    const rows: Array<{ cierre: string }> = await AppDataSource.query(
      `SELECT cierre FROM precio WHERE empresa_id = $1 AND fecha > $2 ORDER BY fecha ASC LIMIT 1`,
      [r.empresaId, r.fecha],
    );
    if (!rows.length) continue; // aún no hay cierre nuevo: sigue abierta
    const res = Number(rows[0].cierre);
    const ref = Number(r.precioRef);
    const resultado = res > ref ? 'sube' : res < ref ? 'baja' : 'igual';
    r.precioResultado = String(res); r.resultado = resultado; r.estado = 'resuelta';
    await rondaRepo.save(r);

    const apuestas = await apRepo.find({ where: { rondaId: r.id, resuelta: false } });
    for (const a of apuestas) {
      const m = Number(a.monto);
      const pago = resultado === 'igual' ? m : a.direccion === resultado ? m * 2 : 0;
      if (pago > 0) {
        const s = await saldoDe(a.usuarioId);
        s.saldo = String(Number(s.saldo) + pago);
        await persistirSaldo(s);
      }
      // aporte al ranking global (salvo empate, que es neutro)
      if (resultado !== 'igual') {
        const acierto = a.direccion === resultado;
        await otorgarPuntos(a.usuarioId, 'venta', acierto ? IMP_HAB : -IMP_HAB, `Impulsos: ${acierto ? 'acierto' : 'fallo'}`);
        await otorgarPuntos(a.usuarioId, 'mision', acierto ? IMP_EXP_ACIERTO : IMP_EXP_JUGADA, 'Impulsos');
      }
      a.pago = String(pago); a.resuelta = true;
      await apRepo.save(a);
    }
  }
}

// GET /impulsos -> estado del juego: empresa del día, saldo, tu apuesta, último resultado
impulsosRouter.get('/', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const { bono } = await saldoDeConBono(uid);   // aplica el bono (si toca) y captura el flag
  await resolverPendientes();
  const saldo = await saldoDe(uid);             // saldo final (bono ya aplicado, no se re-otorga)
  const ronda = await rondaDeHoy();
  if (!ronda) { res.json({ saldo: Number(saldo.saldo), maximo: Number(saldo.maximo), bonoSemanal: bono, ronda: null }); return; }

  const emp = await AppDataSource.getRepository(Empresa).findOne({ where: { id: ronda.empresaId } });
  const miApuesta = await AppDataSource.getRepository(ImpulsoApuesta).findOne({ where: { rondaId: ronda.id, usuarioId: uid } });

  // último resultado resuelto del usuario (para mostrar cómo le fue)
  const ult: Array<{ direccion: string; monto: string; pago: string; resultado: string; razon_social: string; fecha: string }> = await AppDataSource.query(
    `SELECT a.direccion, a.monto, a.pago, r.resultado, e.razon_social, r.fecha
     FROM impulso_apuesta a JOIN impulso_ronda r ON a.ronda_id = r.id JOIN empresa e ON r.empresa_id = e.id
     WHERE a.usuario_id = $1 AND a.resuelta = true ORDER BY r.fecha DESC LIMIT 1`,
    [uid],
  );

  res.json({
    saldo: Number(saldo.saldo),
    maximo: Number(saldo.maximo),
    bonoSemanal: bono,
    ronda: {
      fecha: ronda.fecha,
      empresa: emp ? { empresaId: emp.id, razonSocial: emp.razonSocial, sector: emp.sector } : null,
      precioRef: Number(ronda.precioRef),
      miApuesta: miApuesta ? { direccion: miApuesta.direccion, monto: Number(miApuesta.monto) } : null,
    },
    ultimo: ult.length ? {
      razonSocial: ult[0].razon_social, fecha: ult[0].fecha, direccion: ult[0].direccion,
      monto: Number(ult[0].monto), pago: Number(ult[0].pago), resultado: ult[0].resultado,
      acierto: Number(ult[0].pago) > Number(ult[0].monto),
      expGanado: ult[0].resultado === 'igual' ? 0 : Number(ult[0].pago) > Number(ult[0].monto) ? IMP_EXP_ACIERTO : IMP_EXP_JUGADA,
      habCambio: ult[0].resultado === 'igual' ? 0 : Number(ult[0].pago) > Number(ult[0].monto) ? IMP_HAB : -IMP_HAB,
    } : null,
  });
});

// POST /impulsos/apostar { direccion, monto }
impulsosRouter.post('/apostar', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  await resolverPendientes();
  const direccion = req.body?.direccion;
  const monto = Number(req.body?.monto);
  if (direccion !== 'sube' && direccion !== 'baja') { res.status(400).json({ error: 'dirección inválida' }); return; }
  if (!monto || monto <= 0) { res.status(400).json({ error: 'monto inválido' }); return; }

  const ronda = await rondaDeHoy();
  if (!ronda) { res.status(400).json({ error: 'no hay ronda disponible' }); return; }
  if (new Date().getHours() >= 23) { res.status(400).json({ error: 'las apuestas de hoy ya cerraron (23:00)' }); return; }
  const apRepo = AppDataSource.getRepository(ImpulsoApuesta);
  const ya = await apRepo.findOne({ where: { rondaId: ronda.id, usuarioId: uid } });
  if (ya) { res.status(409).json({ error: 'ya apostaste hoy' }); return; }

  const saldo = await saldoDe(uid);
  if (Number(saldo.saldo) < monto) { res.status(400).json({ error: 'saldo insuficiente' }); return; }

  saldo.saldo = String(Number(saldo.saldo) - monto);
  await persistirSaldo(saldo);
  await apRepo.save(apRepo.create({ rondaId: ronda.id, usuarioId: uid, direccion, monto: String(monto) }));

  res.json({ saldo: Number(saldo.saldo), apuesta: { direccion, monto } });
});

// GET /impulsos/ranking -> histórico (máximo alcanzado) + actual (saldo) + tu posición
impulsosRouter.get('/ranking', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  await saldoDe(uid); // asegura fila + bono al vuelo

  const filas: Array<{ usuario_id: string; saldo: string; maximo: string; apodo: string | null; icono: string | null }> = await AppDataSource.query(
    `SELECT s.usuario_id, s.saldo, s.maximo, u.apodo, u.icono
     FROM impulso_saldo s JOIN usuario u ON u.id = s.usuario_id`,
  );

  const conRango = (clave: 'saldo' | 'maximo') => {
    const ord = [...filas].sort((a, b) => Number(b[clave]) - Number(a[clave]));
    const top = ord.slice(0, 10).map((f, i) => ({ posicion: i + 1, apodo: f.apodo || 'Jugador', icono: f.icono, valor: Math.round(Number(f[clave])) }));
    const idx = ord.findIndex((f) => f.usuario_id === uid);
    return { top, yo: idx >= 0 ? { posicion: idx + 1, valor: Math.round(Number(ord[idx][clave])) } : null };
  };

  const actual = conRango('saldo');
  const historico = conRango('maximo');
  res.json({ total: filas.length, actual, historico });
});

// GET /impulsos/historial?dias=N -> serie temporal del saldo del usuario
impulsosRouter.get('/historial', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  await saldoDe(uid);
  const dias = Math.min(3650, Math.max(1, Number(req.query.dias) || 90));
  const filas: Array<{ momento: string; saldo: string }> = await AppDataSource.query(
    `SELECT momento, saldo FROM impulso_movimiento
     WHERE usuario_id = $1 AND momento >= now() - ($2 || ' days')::interval
     ORDER BY momento ASC`,
    [uid, dias],
  );
  res.json(filas.map((f) => ({ momento: f.momento, saldo: Math.round(Number(f.saldo)) })));
});

// ==================== Tareas programadas (scheduler) =======================
// Resuelve rondas pendientes y asegura la ronda del día. Correr a las 05:00.
export async function jobRondasImpulsos(): Promise<void> {
  await resolverPendientes();
  await rondaDeHoy();
}

// Aplica el bono semanal (+10) a todos los jugadores con saldo. Correr lunes 02:00.
export async function jobBonoSemanal(): Promise<number> {
  const saldos = await AppDataSource.getRepository(ImpulsoSaldo).find();
  let otorgados = 0;
  for (const s of saldos) {
    const r = await aplicarBono(s);
    if (r.otorgado) otorgados++;
  }
  return otorgados;
}
