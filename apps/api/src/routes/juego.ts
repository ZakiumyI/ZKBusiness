import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { hoyISO } from '../fechas';
import { Evento } from '../entities/Evento';
import { estadoDe } from './eventos';
import { Cartera } from '../entities/Cartera';
import { Posicion } from '../entities/Posicion';
import { Transaccion } from '../entities/Transaccion';
import { Empresa } from '../entities/Empresa';
import { Precio } from '../entities/Precio';
import { Dividendo } from '../entities/Dividendo';
import { authMiddleware, AuthedRequest } from '../auth';
import { otorgarPuntos, ESCALA_VENTA } from './puntaje';

export const juegoRouter = Router();
juegoRouter.use(authMiddleware);

// Spread sintético: compras un poco más caro, vendes un poco más barato.
// Enseña que operar tiene un costo, sin necesitar datos intradía.
const FACTOR_COMPRA = 1.005;
const FACTOR_VENTA = 0.995;

// --- helpers -------------------------------------------------------------
async function ultimoCierre(empresaId: string): Promise<number | null> {
  const p = await AppDataSource.getRepository(Precio).findOne({
    where: { empresaId },
    order: { fecha: 'DESC' },
  });
  return p ? Number(p.cierre) : null;
}

function mesesEntre(desde: string, hasta: Date): number {
  const d = new Date(desde);
  let m = (hasta.getFullYear() - d.getFullYear()) * 12 + (hasta.getMonth() - d.getMonth());
  if (hasta.getDate() < d.getDate()) m -= 1; // aún no completa el mes
  return Math.max(0, m);
}

// Acredita aportes pendientes (lazy: al leer o al operar).
// - Carteras de evento (T1): aporte SEMANAL, acotado a la fecha de cierre.
// - Cartera principal (F1): aporte mensual, como siempre.
async function acreditar(cartera: Cartera): Promise<Cartera> {
  if (cartera.tipo === 'evento' && cartera.eventoId) return acreditarEventoSemanal(cartera);
  if (cartera.modo !== 'inicial_mensual') return cartera;
  const meses = mesesEntre(cartera.ultimoAporte, new Date());
  if (meses <= 0) return cartera;
  const aporte = Number(cartera.aporteMensual) * meses;
  cartera.efectivo = (Number(cartera.efectivo) + aporte).toFixed(2);
  cartera.aportado = (Number(cartera.aportado) + aporte).toFixed(2);
  const nuevo = new Date(cartera.ultimoAporte);
  nuevo.setMonth(nuevo.getMonth() + meses);
  cartera.ultimoAporte = hoyISO(nuevo);
  return AppDataSource.getRepository(Cartera).save(cartera);
}

// semanas completas entre una fecha (string ISO) y un instante
function semanasEntre(desde: string, hasta: Date): number {
  const d0 = new Date(desde.slice(0, 10) + 'T00:00:00');
  const ms = hasta.getTime() - d0.getTime();
  return ms <= 0 ? 0 : Math.floor(ms / (7 * 24 * 3600 * 1000));
}

// aporte semanal de una cartera de evento, acotado al cierre del evento
async function acreditarEventoSemanal(cartera: Cartera): Promise<Cartera> {
  const aporteSem = Number(cartera.aporteMensual); // en carteras de evento guarda el aporte semanal
  if (!(aporteSem > 0) || !cartera.eventoId) return cartera;
  const ev = await AppDataSource.getRepository(Evento).findOne({ where: { id: cartera.eventoId } });
  if (!ev) return cartera;
  // el aporte solo corre hasta el cierre: no se acreditan semanas posteriores
  const ahora = new Date();
  const cierre = new Date(String(ev.fechaCierre).slice(0, 10) + 'T23:59:59');
  const tope = ahora < cierre ? ahora : cierre;
  const semanas = semanasEntre(cartera.ultimoAporte, tope);
  if (semanas <= 0) return cartera;
  const aporte = aporteSem * semanas;
  cartera.efectivo = (Number(cartera.efectivo) + aporte).toFixed(2);
  cartera.aportado = (Number(cartera.aportado) + aporte).toFixed(2);
  const nuevo = new Date(cartera.ultimoAporte.slice(0, 10) + 'T00:00:00');
  nuevo.setDate(nuevo.getDate() + semanas * 7);
  cartera.ultimoAporte = hoyISO(nuevo);
  return AppDataSource.getRepository(Cartera).save(cartera);
}

function isoFecha(d: unknown): string {
  if (typeof d === 'string') return d.slice(0, 10);
  const x = d as Date;
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

// Acredita a la caja los dividendos cobrados según las acciones que tenías al
// día de cada pago. Idempotente vía el marcador ultimoDividendo.
async function acreditarDividendos(cartera: Cartera): Promise<Cartera> {
  const hoy = new Date().toISOString().slice(0, 10);
  if (cartera.ultimoDividendo === hoy) return cartera;
  const desde = cartera.ultimoDividendo ?? '1900-01-01';

  const txs = await AppDataSource.getRepository(Transaccion).find({ where: { carteraId: cartera.id }, order: { fecha: 'ASC' } });
  txs.forEach((t) => { t.fecha = isoFecha(t.fecha); });
  const empresaIds = [...new Set(txs.map((t) => t.empresaId))];

  let total = 0;
  if (empresaIds.length) {
    const divs = await AppDataSource.getRepository(Dividendo).createQueryBuilder('d')
      .where('d.empresaId IN (:...ids) AND d.fecha > :desde AND d.fecha <= :hoy', { ids: empresaIds, desde, hoy })
      .orderBy('d.fecha', 'ASC')
      .getMany();
    for (const d of divs) {
      const fechaDiv = isoFecha(d.fecha);
      let cant = 0;
      for (const t of txs) {
        if (t.fecha > fechaDiv) break; // txs ascendentes: ya pasamos la fecha del pago
        if (t.empresaId !== d.empresaId) continue;
        cant += t.tipo === 'compra' ? Number(t.cantidad) : -Number(t.cantidad);
      }
      if (cant > 0) total += cant * Number(d.monto); // acciones que tenías × monto por acción
    }
  }
  cartera.efectivo = (Number(cartera.efectivo) + total).toFixed(2);
  cartera.dividendosRecibidos = (Number(cartera.dividendosRecibidos) + total).toFixed(2);
  cartera.ultimoDividendo = hoy;
  return AppDataSource.getRepository(Cartera).save(cartera);
}

function carteraDe(usuarioId: string) {
  return AppDataSource.getRepository(Cartera).findOne({ where: { usuarioId, tipo: 'principal' } });
}

// resuelve la cartera objetivo: principal, o la de un evento (?evento=clave)
async function carteraObjetivo(usuarioId: string, eventoClave?: string) {
  if (!eventoClave) return carteraDe(usuarioId);
  const ev = await AppDataSource.getRepository(Evento).findOne({ where: { clave: eventoClave } });
  if (!ev) return null;
  return AppDataSource.getRepository(Cartera).findOne({ where: { usuarioId, tipo: 'evento', eventoId: ev.id } });
}

// para operaciones de escritura: bloquea si la cartera es de un evento que no está en curso
async function motivoNoOperable(cartera: Cartera): Promise<string | null> {
  if (cartera.tipo !== 'evento' || !cartera.eventoId) return null;
  const ev = await AppDataSource.getRepository(Evento).findOne({ where: { id: cartera.eventoId } });
  if (!ev) return 'evento no existe';
  return estadoDe(ev, hoyISO()) === 'en_curso' ? null : 'el evento no está en curso';
}


// --- crear / ver ---------------------------------------------------------

// POST /juego/cartera  { modo, capitalInicial, aporteMensual? }
juegoRouter.post('/cartera', async (req: AuthedRequest, res) => {
  if (await carteraDe(req.userId!)) {
    res.status(409).json({ error: 'ya tienes una cartera' });
    return;
  }
  const { modo, capitalInicial, aporteMensual } = req.body ?? {};
  if (modo !== 'inicial' && modo !== 'inicial_mensual') {
    res.status(400).json({ error: 'modo inválido' });
    return;
  }
  const cap = Number(capitalInicial);
  if (!(cap > 0)) {
    res.status(400).json({ error: 'capital inicial inválido' });
    return;
  }
  const aporte = modo === 'inicial_mensual' ? Number(aporteMensual) || 0 : 0;
  const repo = AppDataSource.getRepository(Cartera);
  const cartera = repo.create({
    usuarioId: req.userId!, modo,
    capitalInicial: cap.toFixed(2), aporteMensual: aporte.toFixed(2),
    efectivo: cap.toFixed(2), aportado: cap.toFixed(2),
    inicio: hoyISO(), ultimoAporte: hoyISO(),
  });
  await repo.save(cartera);
  res.status(201).json({ id: cartera.id });
});

// GET /juego/cartera  -> cartera valorizada a mercado (último cierre)
juegoRouter.get('/cartera', async (req: AuthedRequest, res) => {
  let cartera = await carteraObjetivo(req.userId!, req.query.evento as string | undefined);
  if (!cartera) { res.status(404).json({ error: 'sin cartera' }); return; }
  cartera = await acreditar(cartera);
  cartera = await acreditarDividendos(cartera);

  const posiciones = await AppDataSource.getRepository(Posicion).find({ where: { carteraId: cartera.id } });
  const empRepo = AppDataSource.getRepository(Empresa);
  let valorPosiciones = 0;
  let valorLiquidacionPos = 0;
  const detalle = [];
  for (const pos of posiciones) {
    const cantidad = Number(pos.cantidad);
    if (cantidad === 0) continue;
    const emp = await empRepo.findOne({ where: { id: pos.empresaId } });
    const precio = await ultimoCierre(pos.empresaId);
    const valor = precio !== null ? cantidad * precio : 0;
    const costo = Number(pos.costoTotal);
    valorPosiciones += valor;
    valorLiquidacionPos += precio !== null ? cantidad * precio * FACTOR_VENTA : 0; // lo que recibirías al vender ahora
    detalle.push({
      empresaId: pos.empresaId,
      razonSocial: emp?.razonSocial ?? '',
      cantidad,
      precioActual: precio,
      valor,
      costo,
      ganancia: precio !== null ? valor - costo : null,
      gananciaPct: costo > 0 && precio !== null ? (valor - costo) / costo : null,
    });
  }

  const efectivo = Number(cartera.efectivo);
  const aportado = Number(cartera.aportado);
  const valorTotal = efectivo + valorPosiciones;
  res.json({
    modo: cartera.modo,
    capitalInicial: Number(cartera.capitalInicial),
    aporteMensual: Number(cartera.aporteMensual),
    inicio: cartera.inicio,
    efectivo,
    aportado,
    valorPosiciones,
    valorTotal,
    valorLiquidacion: efectivo + valorLiquidacionPos, // saldo si vendes todo ahora (con spread)
    dividendosRecibidos: Number(cartera.dividendosRecibidos),
    ganancia: valorTotal - aportado,
    gananciaPct: aportado > 0 ? (valorTotal - aportado) / aportado : null,
    posiciones: detalle,
  });
});

// --- operar --------------------------------------------------------------

// POST /juego/comprar  { empresaId, cantidad }
juegoRouter.post('/comprar', async (req: AuthedRequest, res) => {
  let cartera = await carteraObjetivo(req.userId!, req.query.evento as string | undefined);
  if (!cartera) { res.status(404).json({ error: 'sin cartera' }); return; }
  const _motivo = await motivoNoOperable(cartera);
  if (_motivo) { res.status(403).json({ error: _motivo }); return; }
  cartera = await acreditar(cartera);

  const empresaId = String(req.body?.empresaId ?? '');
  const q = Number(req.body?.cantidad);
  if (!(q > 0)) { res.status(400).json({ error: 'cantidad inválida' }); return; }
  const cierre = await ultimoCierre(empresaId);
  if (cierre === null) { res.status(400).json({ error: 'empresa sin precio' }); return; }
  const precio = cierre * FACTOR_COMPRA; // spread sintético
  const monto = q * precio;
  if (monto > Number(cartera.efectivo)) { res.status(400).json({ error: 'efectivo insuficiente' }); return; }

  cartera.efectivo = (Number(cartera.efectivo) - monto).toFixed(2);
  await AppDataSource.getRepository(Cartera).save(cartera);

  const posRepo = AppDataSource.getRepository(Posicion);
  let pos = await posRepo.findOne({ where: { carteraId: cartera.id, empresaId } });
  if (!pos) pos = posRepo.create({ carteraId: cartera.id, empresaId, cantidad: '0', costoTotal: '0' });
  pos.cantidad = (Number(pos.cantidad) + q).toFixed(4);
  pos.costoTotal = (Number(pos.costoTotal) + monto).toFixed(2);
  await posRepo.save(pos);

  const txRepo = AppDataSource.getRepository(Transaccion);
  await txRepo.save(txRepo.create({
    carteraId: cartera.id, empresaId, tipo: 'compra',
    cantidad: q.toFixed(4), precio: precio.toFixed(4), monto: monto.toFixed(2), fecha: hoyISO(),
  }));
  res.status(201).json({ ok: true, precio, monto });
});

// POST /juego/vender  { empresaId, cantidad }
juegoRouter.post('/vender', async (req: AuthedRequest, res) => {
  let cartera = await carteraObjetivo(req.userId!, req.query.evento as string | undefined);
  if (!cartera) { res.status(404).json({ error: 'sin cartera' }); return; }
  const _motivo = await motivoNoOperable(cartera);
  if (_motivo) { res.status(403).json({ error: _motivo }); return; }
  cartera = await acreditar(cartera);

  const empresaId = String(req.body?.empresaId ?? '');
  const q = Number(req.body?.cantidad);
  if (!(q > 0)) { res.status(400).json({ error: 'cantidad inválida' }); return; }
  const posRepo = AppDataSource.getRepository(Posicion);
  const pos = await posRepo.findOne({ where: { carteraId: cartera.id, empresaId } });
  if (!pos || Number(pos.cantidad) < q) { res.status(400).json({ error: 'no tienes esa cantidad' }); return; }
  const cierre = await ultimoCierre(empresaId);
  if (cierre === null) { res.status(400).json({ error: 'empresa sin precio' }); return; }
  const precio = cierre * FACTOR_VENTA; // spread sintético

  const cantPrev = Number(pos.cantidad);
  const costoPrev = Number(pos.costoTotal);
  const costoVendido = cantPrev > 0 ? (q / cantPrev) * costoPrev : 0;
  const monto = q * precio;

  // --- puntaje INVERSIÓN: retorno% de la venta ponderado por fracción arriesgada ---
  // valor total de la cartera a mercado ANTES de vender
  const todasPos = await posRepo.find({ where: { carteraId: cartera.id } });
  let valorPosMercado = 0;
  for (const p of todasPos) {
    const c = await ultimoCierre(p.empresaId);
    if (c !== null) valorPosMercado += Number(p.cantidad) * c;
  }
  const valorTotalAntes = Number(cartera.efectivo) + valorPosMercado;
  const costoUnit = q > 0 ? costoVendido / q : 0;           // costo promedio de lo vendido
  const retorno = costoUnit > 0 ? (precio - costoUnit) / costoUnit : 0; // realizado, con spread
  const fraccion = valorTotalAntes > 0 ? (q * cierre) / valorTotalAntes : 0;
  const puntosVenta = retorno * fraccion * ESCALA_VENTA;    // gana suma, pierde resta

  pos.cantidad = (cantPrev - q).toFixed(4);
  pos.costoTotal = (costoPrev - costoVendido).toFixed(2);
  await posRepo.save(pos);

  cartera.efectivo = (Number(cartera.efectivo) + monto).toFixed(2);
  await AppDataSource.getRepository(Cartera).save(cartera);

  await otorgarPuntos(
    req.userId!, 'venta', puntosVenta,
    `Venta ${(retorno * 100).toFixed(1)}% · ${(fraccion * 100).toFixed(0)}% de cartera`,
  );

  const txRepo = AppDataSource.getRepository(Transaccion);
  await txRepo.save(txRepo.create({
    carteraId: cartera.id, empresaId, tipo: 'venta',
    cantidad: q.toFixed(4), precio: precio.toFixed(4), monto: monto.toFixed(2), fecha: hoyISO(),
  }));
  res.status(201).json({ ok: true, precio, monto, puntos: puntosVenta });
});

// POST /juego/capital  { monto }  (positivo agrega, negativo retira)
juegoRouter.post('/capital', async (req: AuthedRequest, res) => {
  let cartera = await carteraObjetivo(req.userId!, req.query.evento as string | undefined);
  if (!cartera) { res.status(404).json({ error: 'sin cartera' }); return; }
  // en eventos el capital lo define el config (inicial + aporte semanal): sin aporte/retiro manual
  if (cartera.tipo === 'evento') { res.status(403).json({ error: 'en un evento no puedes añadir ni retirar capital' }); return; }
  const _motivo = await motivoNoOperable(cartera);
  if (_motivo) { res.status(403).json({ error: _motivo }); return; }
  cartera = await acreditar(cartera);
  const monto = Number(req.body?.monto);
  if (!monto || Number.isNaN(monto)) { res.status(400).json({ error: 'monto inválido' }); return; }
  const nuevoEfectivo = Number(cartera.efectivo) + monto;
  if (nuevoEfectivo < 0) { res.status(400).json({ error: 'no puedes retirar más que el efectivo' }); return; }
  cartera.efectivo = nuevoEfectivo.toFixed(2);
  cartera.aportado = (Number(cartera.aportado) + monto).toFixed(2);
  await AppDataSource.getRepository(Cartera).save(cartera);
  res.json({ efectivo: nuevoEfectivo, aportado: Number(cartera.aportado) });
});

// GET /juego/transacciones
juegoRouter.get('/transacciones', async (req: AuthedRequest, res) => {
  const cartera = await carteraObjetivo(req.userId!, req.query.evento as string | undefined);
  if (!cartera) { res.status(404).json({ error: 'sin cartera' }); return; }
  const txs = await AppDataSource.getRepository(Transaccion).find({
    where: { carteraId: cartera.id },
    order: { id: 'DESC' },
    take: 100,
  });
  res.json(txs.map((t) => ({
    tipo: t.tipo,
    empresaId: t.empresaId,
    cantidad: Number(t.cantidad),
    precio: Number(t.precio),
    monto: Number(t.monto),
    fecha: t.fecha,
  })));
});
