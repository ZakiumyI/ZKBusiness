import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { hoyISO } from '../fechas';
import { Evento } from '../entities/Evento';
import { EventoParticipacion } from '../entities/EventoParticipacion';
import { Cartera } from '../entities/Cartera';
import { Posicion } from '../entities/Posicion';
import { Empresa } from '../entities/Empresa';
import { Precio } from '../entities/Precio';
import { Usuario } from '../entities/Usuario';
import { otorgarPuntos } from './puntaje';
import { authMiddleware, AuthedRequest } from '../auth';


export const eventosRouter = Router();
eventosRouter.use(authMiddleware);

const TIPO_NOMBRE: Record<number, string> = { 1: 'Inversión', 2: 'Adivinación', 3: 'Predicción' };


export type EstadoEvento = 'proximo' | 'en_curso' | 'cerrado' | 'finalizado' | 'archivado';

// días que el evento sigue visible/consultable tras el cierre antes de archivarse
const DIAS_GRACIA = 7;
function sumarDias(fecha: string, n: number): string {
  const d = new Date(fecha.slice(0, 10) + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export function estadoDe(e: Evento, hoy: string): EstadoEvento {
  if (hoy < e.fechaInicio) return 'proximo';
  if (hoy <= e.fechaCierre) return 'en_curso';
  if (hoy > sumarDias(e.fechaCierre, DIAS_GRACIA)) return 'archivado';
  if (hoy < e.fechaResultados) return 'cerrado';
  return 'finalizado';
}

const diasHasta = (fecha: string, hoy: string) =>
  Math.max(0, Math.round((new Date(fecha + 'T00:00').getTime() - new Date(hoy + 'T00:00').getTime()) / 86400000));

// GET /eventos -> eventos activos con estado, cuenta regresiva y si participo
eventosRouter.get('/', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const hoy = hoyISO();
  const eventos = await AppDataSource.getRepository(Evento).find({ where: { activo: true }, order: { fechaInicio: 'ASC' } });
  const parts = await AppDataSource.getRepository(EventoParticipacion).find({ where: { usuarioId: uid } });
  const participando = new Set(parts.map((p) => p.eventoId));

  // los archivados (pasada la semana de gracia tras el cierre) ya no se listan
  const visibles = eventos.filter((e) => estadoDe(e, hoy) !== 'archivado');

  res.json(
    visibles.map((e) => {
      const estado = estadoDe(e, hoy);
      const refFecha = estado === 'proximo' ? e.fechaInicio : estado === 'en_curso' ? e.fechaCierre : e.fechaResultados;
      return {
        clave: e.clave,
        tipo: e.tipo,
        tipoNombre: TIPO_NOMBRE[e.tipo] ?? 'Evento',
        nombre: e.nombre,
        descripcion: e.descripcion,
        historia: e.historia,
        config: e.config,
        inicio: e.fechaInicio,
        cierre: e.fechaCierre,
        resultados: e.fechaResultados,
        estado,
        diasRestantes: diasHasta(refFecha, hoy),
        participando: participando.has(e.id),
      };
    }),
  );
});

// POST /eventos/:clave/unirse -> crea la cartera temporal del evento (tipo 1),
// sembrada con monto_inicial + acciones del config. Idempotente.
eventosRouter.post('/:clave/unirse', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const ev = await AppDataSource.getRepository(Evento).findOne({ where: { clave: req.params.clave, activo: true } });
  if (!ev) { res.status(404).json({ error: 'evento no existe' }); return; }
  if (ev.tipo !== 1) { res.status(400).json({ error: 'este evento no usa cartera' }); return; }
  if (estadoDe(ev, hoyISO()) !== 'en_curso') { res.status(400).json({ error: 'el evento no está en curso' }); return; }

  const cartRepo = AppDataSource.getRepository(Cartera);
  const yaTiene = await cartRepo.findOne({ where: { usuarioId: uid, tipo: 'evento', eventoId: ev.id } });
  if (yaTiene) { res.json({ carteraId: yaTiene.id, yaInscrito: true }); return; }

  const cfg = (ev.config ?? {}) as { monto_inicial?: number; aporte_semanal?: number; acciones?: Array<{ rut: number; cantidad: number }> };
  const montoInicial = Number(cfg.monto_inicial ?? 0);
  const aporteSemanal = Number(cfg.aporte_semanal ?? 0);

  // sembrar posiciones desde acciones[] (resolviendo rut -> empresa y último cierre)
  const empRepo = AppDataSource.getRepository(Empresa);
  const precioRepo = AppDataSource.getRepository(Precio);
  const posiciones: Array<{ empresaId: string; cantidad: number; costoTotal: number }> = [];
  let costoAcciones = 0;
  for (const a of cfg.acciones ?? []) {
    const emp = await empRepo.findOne({ where: { rut: a.rut } });
    if (!emp) continue;
    const pr = await precioRepo.findOne({ where: { empresaId: emp.id }, order: { fecha: 'DESC' } });
    const cierre = pr ? Number(pr.cierre) : 0;
    const costo = cierre * a.cantidad;
    costoAcciones += costo;
    posiciones.push({ empresaId: emp.id, cantidad: a.cantidad, costoTotal: costo });
  }

  const hoy = hoyISO();
  const cartera = await cartRepo.save(cartRepo.create({
    usuarioId: uid, tipo: 'evento', eventoId: ev.id,
    modo: aporteSemanal > 0 ? 'inicial_mensual' : 'inicial',
    capitalInicial: String(montoInicial), aporteMensual: String(aporteSemanal),
    efectivo: String(montoInicial), aportado: String(montoInicial + costoAcciones),
    inicio: hoy, ultimoAporte: hoy,
  }));

  const posRepo = AppDataSource.getRepository(Posicion);
  for (const p of posiciones) {
    await posRepo.save(posRepo.create({ carteraId: cartera.id, empresaId: p.empresaId, cantidad: String(p.cantidad), costoTotal: String(p.costoTotal) }));
  }

  await AppDataSource.getRepository(EventoParticipacion).save(
    AppDataSource.getRepository(EventoParticipacion).create({ eventoId: ev.id, usuarioId: uid, carteraId: cartera.id }),
  );

  res.json({ carteraId: cartera.id, montoInicial, aporteSemanal, posiciones: posiciones.length });
});

// ==================== T2 · Adivinación ======================================
import { EventoPrediccion } from '../entities/EventoPrediccion';

// GET /eventos/:clave/t2 -> empresas del evento + fecha objetivo + predicción propia
eventosRouter.get('/:clave/t2', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const ev = await AppDataSource.getRepository(Evento).findOne({ where: { clave: req.params.clave, activo: true } });
  if (!ev || ev.tipo !== 2) { res.status(404).json({ error: 'evento de adivinación no existe' }); return; }

  const cfg = (ev.config ?? {}) as { empresas?: number[]; con_magnitud?: boolean };
  const ruts = cfg.empresas ?? [];
  const empRepo = AppDataSource.getRepository(Empresa);
  const precioRepo = AppDataSource.getRepository(Precio);
  const empresas = [];
  for (const rut of ruts) {
    const e = await empRepo.findOne({ where: { rut } });
    if (!e) continue;
    const pr = await precioRepo.findOne({ where: { empresaId: e.id }, order: { fecha: 'DESC' } });
    const prIni = await precioRepo.createQueryBuilder('p')
      .where('p.empresaId = :e AND p.fecha <= :f', { e: e.id, f: ev.fechaInicio })
      .orderBy('p.fecha', 'DESC').getOne();
    empresas.push({
      empresaId: e.id, rut: e.rut, razonSocial: e.razonSocial, sector: e.sector,
      cierreActual: pr ? Number(pr.cierre) : null,
      cierreInicio: prIni ? Number(prIni.cierre) : null,
    });
  }

  const pred = await AppDataSource.getRepository(EventoPrediccion).findOne({ where: { eventoId: ev.id, usuarioId: uid } });
  res.json({
    clave: ev.clave, nombre: ev.nombre, historia: ev.historia,
    estado: estadoDe(ev, hoyISO()), editable: estadoDe(ev, hoyISO()) === 'en_curso',
    fechaInicio: ev.fechaInicio, fechaObjetivo: ev.fechaCierre, conMagnitud: cfg.con_magnitud !== false,
    empresas, prediccion: pred?.datos ?? null,
  });
});

// POST /eventos/:clave/t2 -> guarda/actualiza la predicción (orden + magnitud)
eventosRouter.post('/:clave/t2', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const ev = await AppDataSource.getRepository(Evento).findOne({ where: { clave: req.params.clave, activo: true } });
  if (!ev || ev.tipo !== 2) { res.status(404).json({ error: 'evento de adivinación no existe' }); return; }
  if (estadoDe(ev, hoyISO()) !== 'en_curso') { res.status(403).json({ error: 'el evento no está en curso' }); return; }

  const orden = Array.isArray(req.body?.orden) ? req.body.orden : null;
  if (!orden) { res.status(400).json({ error: 'orden inválido' }); return; }

  const repo = AppDataSource.getRepository(EventoPrediccion);
  const existe = await repo.findOne({ where: { eventoId: ev.id, usuarioId: uid } });
  if (existe) {
    existe.datos = { orden };
    await repo.save(existe);
  } else {
    await repo.save(repo.create({ eventoId: ev.id, usuarioId: uid, datos: { orden } }));
  }
  res.json({ guardado: true });
});

// ==================== T2 · Resultados y puntaje ==============================
const K_ORDEN_T2 = 10;          // puntos por acierto de posición
const BONUS_PERFECCION_T2 = 200; // orden exacto
const UMBRAL_EXPERTO = 1.5;      // % de error para ser "experto" en una empresa

// variación real (%) de cada empresa entre el cierre de inicio y el objetivo
async function varsRealesT2(ev: Evento): Promise<Map<string, number>> {
  const cfg = (ev.config ?? {}) as { empresas?: number[] };
  const empRepo = AppDataSource.getRepository(Empresa);
  const precioRepo = AppDataSource.getRepository(Precio);
  const out = new Map<string, number>();
  for (const rut of cfg.empresas ?? []) {
    const e = await empRepo.findOne({ where: { rut } });
    if (!e) continue;
    const pIni = await precioRepo.createQueryBuilder('p').where('p.empresaId=:e AND p.fecha<=:f', { e: e.id, f: ev.fechaInicio }).orderBy('p.fecha', 'DESC').getOne();
    const pFin = await precioRepo.createQueryBuilder('p').where('p.empresaId=:e AND p.fecha<=:f', { e: e.id, f: ev.fechaCierre }).orderBy('p.fecha', 'DESC').getOne();
    if (pIni && pFin && Number(pIni.cierre) > 0) out.set(e.id, ((Number(pFin.cierre) - Number(pIni.cierre)) / Number(pIni.cierre)) * 100);
  }
  return out;
}

interface OrdenItem { empresaId: string; unidad: string; valor: number; direccion: string }

// puntúa una predicción T2 contra las variaciones reales
export function puntuarT2(orden: OrdenItem[], vars: Map<string, number>, cierreInicio: Map<string, number>) {
  const rankingReal = [...vars.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const posReal = new Map(rankingReal.map((id, i) => [id, i]));
  const N = orden.length;

  let ptsOrden = 0, ptsMag = 0;
  const porEmpresa = orden.map((o, posPred) => {
    const pr = posReal.get(o.empresaId);
    const aciertoPos = pr != null ? Math.max(0, N - Math.abs(posPred - pr)) : 0;
    ptsOrden += aciertoPos * K_ORDEN_T2;

    const real = vars.get(o.empresaId);
    let errAbs = Infinity, magOK = false, dirOK = false;
    if (real != null) {
      const signoReal = real > 0.1 ? 'sube' : real < -0.1 ? 'baja' : 'mantiene';
      dirOK = o.direccion === signoReal;
      // magnitud predicha en %
      let predPct = o.valor;
      if (o.unidad === '$' && cierreInicio.get(o.empresaId)) predPct = (o.valor / cierreInicio.get(o.empresaId)!) * 100;
      const predFirmado = o.direccion === 'baja' ? -predPct : o.direccion === 'mantiene' ? 0 : predPct;
      errAbs = Math.abs(predFirmado - real);
      if (dirOK) { ptsMag += Math.max(0, 100 - errAbs * 8); magOK = errAbs <= UMBRAL_EXPERTO; }
    }
    return { empresaId: o.empresaId, posPred, posReal: pr ?? null, dirOK, errAbs: Number.isFinite(errAbs) ? Number(errAbs.toFixed(2)) : null, expertoEmpresa: magOK, tuDir: o.direccion, tuValor: o.valor, tuUnidad: o.unidad, variacionReal: real != null ? Number(real.toFixed(2)) : null };
  });

  const ordenPerfecto = porEmpresa.every((p) => p.posPred === p.posReal);
  const bonus = ordenPerfecto ? BONUS_PERFECCION_T2 : 0;
  return { total: Math.round(ptsOrden + ptsMag + bonus), ptsOrden: Math.round(ptsOrden), ptsMag: Math.round(ptsMag), bonus, ordenPerfecto, porEmpresa, rankingReal };
}

// GET /eventos/:clave/resultados -> resultados de T2 (ligas + tu desglose)
eventosRouter.get('/:clave/resultados', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const ev = await AppDataSource.getRepository(Evento).findOne({ where: { clave: req.params.clave, activo: true } });
  if (!ev || ev.tipo !== 2) { res.status(404).json({ error: 'no existe' }); return; }
  if (hoyISO() < ev.fechaResultados) { res.json({ listo: false, disponibleEl: ev.fechaResultados }); return; }

  const vars = await varsRealesT2(ev);
  if (vars.size === 0) { res.json({ listo: false, motivo: 'faltan precios de la fecha objetivo' }); return; }

  // mapas auxiliares
  const empRepo = AppDataSource.getRepository(Empresa);
  const precioRepo = AppDataSource.getRepository(Precio);
  const cfg = (ev.config ?? {}) as { empresas?: number[] };
  const cierreInicio = new Map<string, number>();
  const nombre = new Map<string, string>();
  for (const rut of cfg.empresas ?? []) {
    const e = await empRepo.findOne({ where: { rut } }); if (!e) continue;
    nombre.set(e.id, e.razonSocial);
    const pIni = await precioRepo.createQueryBuilder('p').where('p.empresaId=:e AND p.fecha<=:f', { e: e.id, f: ev.fechaInicio }).orderBy('p.fecha', 'DESC').getOne();
    if (pIni) cierreInicio.set(e.id, Number(pIni.cierre));
  }

  const preds = await AppDataSource.getRepository(EventoPrediccion).find({ where: { eventoId: ev.id } });
  const usuarios = await AppDataSource.getRepository(Usuario).find();
  const uMap = new Map(usuarios.map((u) => [u.id, u]));

  const evaluados = preds.map((p) => {
    const orden = ((p.datos as { orden?: OrdenItem[] }).orden) ?? [];
    const r = puntuarT2(orden, vars, cierreInicio);
    return { usuarioId: p.usuarioId, apodo: uMap.get(p.usuarioId)?.apodo || 'Inversionista', icono: uMap.get(p.usuarioId)?.icono || null, ...r };
  });
  evaluados.sort((a, b) => b.total - a.total);

  // reparto de premios (idempotente). En T2 la participación se crea aquí,
  // porque el jugador solo tenía su predicción guardada.
  const partRepo = AppDataSource.getRepository(EventoParticipacion);
  for (let i = 0; i < evaluados.length; i++) {
    const e = evaluados[i];
    let part = await partRepo.findOne({ where: { eventoId: ev.id, usuarioId: e.usuarioId } });
    if (!part) part = partRepo.create({ eventoId: ev.id, usuarioId: e.usuarioId });
    if (!part.premiado) {
      const podio = i === 0 ? 100 : i === 1 ? 60 : i === 2 ? 40 : 0;
      const exp = 20 + podio + Math.round(e.total / 10);   // INVERSOR base + podio + desempeño
      const hab = Math.round(e.total / 40);                // HABILIDAD (menos que INVERSOR)
      await otorgarPuntos(e.usuarioId, 'mision', exp, `Evento ${ev.nombre}: puesto ${i + 1}`);
      if (hab !== 0) await otorgarPuntos(e.usuarioId, 'venta', hab, `Evento ${ev.nombre}: predicción`);
      part.premiado = true; part.puntajeFinal = String(e.total); part.posicionFinal = i + 1;
      await partRepo.save(part);
    }
  }

  // ligas
  const ligaExpertos = evaluados.filter((e) => e.ordenPerfecto).map((e) => ({ apodo: e.apodo, icono: e.icono, total: e.total }));
  const expertosEmpresa: Record<string, { nombre: string; jugadores: string[] }> = {};
  for (const e of evaluados) for (const pe of e.porEmpresa) if (pe.expertoEmpresa) {
    const k = pe.empresaId;
    if (!expertosEmpresa[k]) expertosEmpresa[k] = { nombre: nombre.get(k) || k, jugadores: [] };
    expertosEmpresa[k].jugadores.push(e.apodo);
  }

  const yo = evaluados.find((e) => e.usuarioId === uid) ?? null;
  const rankingReal = [...vars.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => ({ empresaId: id, nombre: nombre.get(id) || id, variacion: Number(vars.get(id)!.toFixed(2)) }));

  res.json({
    listo: true,
    total: evaluados.length,
    fechaInicio: ev.fechaInicio,
    fechaObjetivo: ev.fechaCierre,
    rankingReal,
    ligaExpertos,
    expertosEmpresa: Object.values(expertosEmpresa),
    top: evaluados.slice(0, 10).map((e, i) => ({ posicion: i + 1, apodo: e.apodo, icono: e.icono, total: e.total, ordenPerfecto: e.ordenPerfecto })),
    yo: yo ? { posicion: evaluados.findIndex((e) => e.usuarioId === uid) + 1, total: yo.total, ptsOrden: yo.ptsOrden, ptsMag: yo.ptsMag, bonus: yo.bonus, ordenPerfecto: yo.ordenPerfecto, porEmpresa: yo.porEmpresa.map((pe) => ({ nombre: nombre.get(pe.empresaId) || pe.empresaId, posPred: pe.posPred, posReal: pe.posReal, dirOK: pe.dirOK, errAbs: pe.errAbs, experto: pe.expertoEmpresa, tuDir: pe.tuDir, tuValor: pe.tuValor, tuUnidad: pe.tuUnidad, variacionReal: pe.variacionReal })) } : null,
  });
});

// ==================== T1 · Resultados de Inversión ==========================
// GET /eventos/:clave/resultado-t1 -> ranking por capital final + reparto de premios
eventosRouter.get('/:clave/resultado-t1', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const ev = await AppDataSource.getRepository(Evento).findOne({ where: { clave: req.params.clave, activo: true } });
  if (!ev || ev.tipo !== 1) { res.status(404).json({ error: 'no existe' }); return; }
  if (hoyISO() < ev.fechaResultados) { res.json({ listo: false, disponibleEl: ev.fechaResultados }); return; }

  const cartRepo = AppDataSource.getRepository(Cartera);
  const posRepo = AppDataSource.getRepository(Posicion);
  const precioRepo = AppDataSource.getRepository(Precio);
  const empRepo = AppDataSource.getRepository(Empresa);
  const partRepo = AppDataSource.getRepository(EventoParticipacion);
  const usuarios = await AppDataSource.getRepository(Usuario).find();
  const uMap = new Map(usuarios.map((u) => [u.id, u]));

  const carteras = await cartRepo.find({ where: { tipo: 'evento', eventoId: ev.id } });
  const evaluados = [];
  for (const c of carteras) {
    const posiciones = await posRepo.find({ where: { carteraId: c.id } });
    let valorPos = 0;
    const detalle = [];
    for (const p of posiciones) {
      if (Number(p.cantidad) <= 0) continue;
      const pr = await precioRepo.createQueryBuilder('x').where('x.empresaId=:e AND x.fecha<=:f', { e: p.empresaId, f: ev.fechaCierre }).orderBy('x.fecha', 'DESC').getOne();
      const cierre = pr ? Number(pr.cierre) : 0;
      const v = Number(p.cantidad) * cierre;
      valorPos += v;
      const e = await empRepo.findOne({ where: { id: p.empresaId } });
      detalle.push({ nombre: e?.razonSocial ?? p.empresaId, cantidad: Number(p.cantidad), valor: Math.round(v), costo: Math.round(Number(p.costoTotal)) });
    }
    const capital = Number(c.efectivo) + valorPos;
    const aportado = Number(c.aportado);
    const gain = aportado > 0 ? ((capital - aportado) / aportado) * 100 : 0;
    evaluados.push({ usuarioId: c.usuarioId, apodo: uMap.get(c.usuarioId)?.apodo || 'Inversionista', icono: uMap.get(c.usuarioId)?.icono || null, capital: Math.round(capital), efectivo: Math.round(Number(c.efectivo)), aportado: Math.round(aportado), gain: Number(gain.toFixed(2)), detalle });
  }
  evaluados.sort((a, b) => b.capital - a.capital);

  // reparto de premios (idempotente por participacion.premiado)
  for (let i = 0; i < evaluados.length; i++) {
    const e = evaluados[i];
    const part = await partRepo.findOne({ where: { eventoId: ev.id, usuarioId: e.usuarioId } });
    if (part && !part.premiado) {
      const podio = i === 0 ? 100 : i === 1 ? 60 : i === 2 ? 40 : 0;
      const exp = 30 + podio;                                       // INVERSOR base + podio (el gain positivo ya suma vía la venta)
      const hab = Math.round(e.gain);                              // HABILIDAD (con signo)
      await otorgarPuntos(e.usuarioId, 'mision', exp, `Evento ${ev.nombre}: puesto ${i + 1}`);
      if (hab !== 0) await otorgarPuntos(e.usuarioId, 'venta', hab, `Evento ${ev.nombre}: rendimiento`);
      part.premiado = true; part.puntajeFinal = String(e.capital); part.posicionFinal = i + 1;
      await partRepo.save(part);
    }
  }

  const idx = evaluados.findIndex((e) => e.usuarioId === uid);
  res.json({
    listo: true,
    total: evaluados.length,
    top: evaluados.slice(0, 10).map((e, i) => ({ posicion: i + 1, apodo: e.apodo, icono: e.icono, capital: e.capital, gain: e.gain })),
    yo: idx >= 0 ? { posicion: idx + 1, capital: evaluados[idx].capital, efectivo: evaluados[idx].efectivo, aportado: evaluados[idx].aportado, gain: evaluados[idx].gain, detalle: evaluados[idx].detalle } : null,
  });
});

// ==================== T3 · Predicción (estados contables) ===================
const ETIQUETA_IND: Record<string, string> = { activos: 'Activos', utilidad: 'Utilidad', patrimonio: 'Patrimonio', ingresos: 'Ingresos', deuda: 'Deuda', pasivos: 'Pasivos' };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// último valor contable (best-effort) de un indicador para una empresa
async function valorContable(empresaId: string, indicador: string): Promise<number | null> {
  try {
    const rows: Array<{ valor: string }> = await AppDataSource.query(
      `SELECT h.valor FROM hecho h JOIN reporte r ON h.reporte_id = r.id
       WHERE r.empresa_id = $1 AND LOWER(h.concepto) LIKE $2
       ORDER BY r.fecha_cierre DESC, ABS(h.valor) DESC LIMIT 1`,
      [empresaId, `%${indicador.toLowerCase()}%`],
    );
    return rows.length ? Number(rows[0].valor) : null;
  } catch { return null; }
}

// GET /eventos/:clave/t3 -> empresas + indicadores (con valor actual) + predicción
eventosRouter.get('/:clave/t3', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const ev = await AppDataSource.getRepository(Evento).findOne({ where: { clave: req.params.clave, activo: true } });
  if (!ev || ev.tipo !== 3) { res.status(404).json({ error: 'evento de predicción no existe' }); return; }

  const cfg = (ev.config ?? {}) as { empresas?: number[]; empresa_rut?: number; indicadores?: string[] };
  const ruts = cfg.empresas ?? (cfg.empresa_rut ? [cfg.empresa_rut] : []);
  const inds = cfg.indicadores ?? ['activos', 'utilidad', 'patrimonio'];
  const empRepo = AppDataSource.getRepository(Empresa);
  const empresas = [];
  for (const rut of ruts) {
    const e = await empRepo.findOne({ where: { rut } });
    if (!e) continue;
    const indicadores = [];
    for (const ind of inds) {
      const valor = await valorContable(e.id, ind);
      if (valor == null) continue;   // la empresa no reporta este indicador: no se predice
      indicadores.push({ clave: ind, etiqueta: ETIQUETA_IND[ind] ?? cap(ind), valorActual: valor });
    }
    empresas.push({ empresaId: e.id, razonSocial: e.razonSocial, sector: e.sector, indicadores });
  }

  const pred = await AppDataSource.getRepository(EventoPrediccion).findOne({ where: { eventoId: ev.id, usuarioId: uid } });
  res.json({
    clave: ev.clave, nombre: ev.nombre, historia: ev.historia,
    estado: estadoDe(ev, hoyISO()), editable: estadoDe(ev, hoyISO()) === 'en_curso',
    fechaObjetivo: ev.fechaCierre, empresas, prediccion: pred?.datos ?? null,
  });
});

// POST /eventos/:clave/t3 -> guarda las predicciones sube/baja por indicador
eventosRouter.post('/:clave/t3', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const ev = await AppDataSource.getRepository(Evento).findOne({ where: { clave: req.params.clave, activo: true } });
  if (!ev || ev.tipo !== 3) { res.status(404).json({ error: 'no existe' }); return; }
  if (estadoDe(ev, hoyISO()) !== 'en_curso') { res.status(403).json({ error: 'el evento no está en curso' }); return; }
  const empresasPred = req.body?.empresas;
  if (!empresasPred || typeof empresasPred !== 'object') { res.status(400).json({ error: 'predicción inválida' }); return; }

  const repo = AppDataSource.getRepository(EventoPrediccion);
  const existe = await repo.findOne({ where: { eventoId: ev.id, usuarioId: uid } });
  if (existe) { existe.datos = { empresas: empresasPred }; await repo.save(existe); }
  else await repo.save(repo.create({ eventoId: ev.id, usuarioId: uid, datos: { empresas: empresasPred } }));
  res.json({ guardado: true });
});

// ==================== T3 · Resultados de Predicción =========================
const K_ACIERTO_T3 = 100;
const BONUS_PERFECCION_T3 = 300;

// valor de un indicador según el estado disponible hasta cierta fecha
async function valorAsOf(empresaId: string, indicador: string, fechaMax: string): Promise<{ valor: number; fecha: string } | null> {
  try {
    const rows: Array<{ valor: string; fecha_cierre: string }> = await AppDataSource.query(
      `SELECT h.valor, r.fecha_cierre FROM hecho h JOIN reporte r ON h.reporte_id = r.id
       WHERE r.empresa_id = $1 AND LOWER(h.concepto) LIKE $2 AND r.fecha_cierre <= $3
       ORDER BY r.fecha_cierre DESC LIMIT 1`,
      [empresaId, `%${indicador.toLowerCase()}%`, fechaMax],
    );
    return rows.length ? { valor: Number(rows[0].valor), fecha: rows[0].fecha_cierre } : null;
  } catch { return null; }
}

// GET /eventos/:clave/resultado-t3
eventosRouter.get('/:clave/resultado-t3', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const ev = await AppDataSource.getRepository(Evento).findOne({ where: { clave: req.params.clave, activo: true } });
  if (!ev || ev.tipo !== 3) { res.status(404).json({ error: 'no existe' }); return; }
  if (hoyISO() < ev.fechaResultados) { res.json({ listo: false, disponibleEl: ev.fechaResultados }); return; }

  const cfg = (ev.config ?? {}) as { empresas?: number[]; empresa_rut?: number; indicadores?: string[] };
  const ruts = cfg.empresas ?? (cfg.empresa_rut ? [cfg.empresa_rut] : []);
  const inds = cfg.indicadores ?? ['activos', 'utilidad', 'patrimonio'];
  const empRepo = AppDataSource.getRepository(Empresa);

  // dirección real por empresa+indicador (solo los que cambiaron y tienen estado nuevo)
  const reales: Record<string, { nombre: string; porInd: Record<string, { dir: 'sube' | 'baja'; anterior: number; nuevo: number }> }> = {};
  for (const rut of ruts) {
    const e = await empRepo.findOne({ where: { rut } });
    if (!e) continue;
    const porInd: Record<string, { dir: 'sube' | 'baja'; anterior: number; nuevo: number }> = {};
    for (const ind of inds) {
      const viejo = await valorAsOf(e.id, ind, ev.fechaInicio);
      const nuevo = await valorAsOf(e.id, ind, ev.fechaCierre);
      if (viejo && nuevo && nuevo.fecha > viejo.fecha && nuevo.valor !== viejo.valor) {
        porInd[ind] = { dir: nuevo.valor > viejo.valor ? 'sube' : 'baja', anterior: viejo.valor, nuevo: nuevo.valor };
      }
    }
    reales[e.id] = { nombre: e.razonSocial, porInd };
  }

  const preds = await AppDataSource.getRepository(EventoPrediccion).find({ where: { eventoId: ev.id } });
  const usuarios = await AppDataSource.getRepository(Usuario).find();
  const uMap = new Map(usuarios.map((u) => [u.id, u]));

  const evaluados = preds.map((p) => {
    const pe = ((p.datos as { empresas?: Record<string, Record<string, string>> }).empresas) ?? {};
    let aciertos = 0, total = 0;
    for (const [empId, info] of Object.entries(reales)) {
      for (const [ind, real] of Object.entries(info.porInd)) {
        total++;
        if (pe[empId]?.[ind] === real.dir) aciertos++;
      }
    }
    const perfecto = total > 0 && aciertos === total;
    const puntaje = aciertos * K_ACIERTO_T3 + (perfecto ? BONUS_PERFECCION_T3 : 0);
    return { usuarioId: p.usuarioId, apodo: uMap.get(p.usuarioId)?.apodo || 'Analista', icono: uMap.get(p.usuarioId)?.icono || null, aciertos, total, perfecto, puntaje };
  });
  evaluados.sort((a, b) => b.puntaje - a.puntaje);

  // reparto de puntos (idempotente; crea participación)
  const partRepo = AppDataSource.getRepository(EventoParticipacion);
  for (let i = 0; i < evaluados.length; i++) {
    const e = evaluados[i];
    let part = await partRepo.findOne({ where: { eventoId: ev.id, usuarioId: e.usuarioId } });
    if (!part) part = partRepo.create({ eventoId: ev.id, usuarioId: e.usuarioId });
    if (!part.premiado) {
      const podio = i === 0 ? 100 : i === 1 ? 60 : i === 2 ? 40 : 0;
      const exp = 20 + podio + Math.round(e.puntaje / 10);
      const hab = Math.round(e.puntaje / 40);
      await otorgarPuntos(e.usuarioId, 'mision', exp, `Evento ${ev.nombre}: puesto ${i + 1}`);
      if (hab !== 0) await otorgarPuntos(e.usuarioId, 'venta', hab, `Evento ${ev.nombre}: predicción`);
      part.premiado = true; part.puntajeFinal = String(e.puntaje); part.posicionFinal = i + 1;
      await partRepo.save(part);
    }
  }

  // desglose del solicitante
  const miPred = (preds.find((p) => p.usuarioId === uid)?.datos as { empresas?: Record<string, Record<string, string>> })?.empresas ?? {};
  const desglose = [];
  for (const [empId, info] of Object.entries(reales)) {
    const indicadores = [];
    for (const [ind, real] of Object.entries(info.porInd)) {
      const tu = miPred[empId]?.[ind] ?? null;
      indicadores.push({ indicador: ETIQUETA_IND[ind] ?? cap(ind), tuDir: tu, dirReal: real.dir, ok: tu === real.dir });
    }
    if (indicadores.length) desglose.push({ nombre: info.nombre, indicadores });
  }
  const idx = evaluados.findIndex((e) => e.usuarioId === uid);

  res.json({
    listo: true,
    total: evaluados.length,
    top: evaluados.slice(0, 10).map((e, i) => ({ posicion: i + 1, apodo: e.apodo, icono: e.icono, puntaje: e.puntaje, aciertos: e.aciertos, totalInd: e.total, perfecto: e.perfecto })),
    yo: idx >= 0 ? { posicion: idx + 1, puntaje: evaluados[idx].puntaje, aciertos: evaluados[idx].aciertos, totalInd: evaluados[idx].total, perfecto: evaluados[idx].perfecto, desglose } : null,
  });
});

// ==================== Administración de eventos =============================
// Admin por variable de entorno ADMIN_EMAIL (lista separada por comas).
async function esAdmin(uid: string): Promise<boolean> {
  const lista = (process.env.ADMIN_EMAIL ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (lista.length === 0) return false;
  const u = await AppDataSource.getRepository(Usuario).findOne({ where: { id: uid } });
  return !!u && lista.includes(u.email.toLowerCase());
}

// GET /eventos/volatilidad?dias=30&limite=15
// Ranking de empresas por volatilidad (desv. est. de retornos diarios) en la ventana.
eventosRouter.get('/volatilidad', async (req: AuthedRequest, res) => {
  if (!(await esAdmin(req.userId!))) { res.status(403).json({ error: 'solo admin' }); return; }
  const dias = Math.min(365, Math.max(5, Number(req.query.dias) || 30));
  const limite = Math.min(50, Math.max(1, Number(req.query.limite) || 15));
  const filas = await AppDataSource.query(
    `WITH ret AS (
       SELECT empresa_id, fecha, cierre,
         cierre / NULLIF(LAG(cierre) OVER (PARTITION BY empresa_id ORDER BY fecha), 0) - 1 AS r
       FROM precio
       WHERE fecha >= (SELECT max(fecha) FROM precio) - $1::int
     )
     SELECT e.rut, e.razon_social, e.sector,
            stddev_samp(ret.r) * 100 AS vol,
            (max(ret.cierre) FILTER (WHERE ret.fecha = (SELECT max(fecha) FROM ret r2 WHERE r2.empresa_id = ret.empresa_id))
             / NULLIF(min(ret.cierre) FILTER (WHERE ret.fecha = (SELECT min(fecha) FROM ret r2 WHERE r2.empresa_id = ret.empresa_id)), 0) - 1) * 100 AS variacion,
            count(ret.r) AS n
     FROM ret JOIN empresa e ON e.id = ret.empresa_id
     WHERE ret.r IS NOT NULL AND e.rut < 99000000
     GROUP BY e.rut, e.razon_social, e.sector
     HAVING count(ret.r) >= 5
     ORDER BY vol DESC NULLS LAST
     LIMIT $2`,
    [dias, limite],
  );
  res.json(filas.map((f: { rut: number; razon_social: string; sector: string | null; vol: string; variacion: string | null; n: string }) => ({
    rut: f.rut, razonSocial: f.razon_social, sector: f.sector,
    volatilidad: Number(Number(f.vol).toFixed(2)),
    variacion: f.variacion == null ? null : Number(Number(f.variacion).toFixed(2)),
    puntos: Number(f.n),
  })));
});

// POST /eventos/admin/crear  (admin)
// body: { tipo, nombre, descripcion?, historia?, clave?,
//         fecha_inicio, fecha_cierre, fecha_resultados,
//         empresas?: number[], auto?: {n, dias},
//         monto_inicial?, aporte_semanal?, acciones?, con_magnitud?, indicadores?: string[] }
eventosRouter.post('/admin/crear', async (req: AuthedRequest, res) => {
  if (!(await esAdmin(req.userId!))) { res.status(403).json({ error: 'solo admin' }); return; }
  try {
    const ev = await crearEventoInterno(req.body ?? {});
    res.status(201).json({ clave: ev.clave, tipo: ev.tipo, nombre: ev.nombre, config: ev.config });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'no se pudo crear' });
  }
});

// ---- lógica reutilizable de creación (endpoint + tareas automáticas) ----
interface CrearEventoOpts {
  tipo: number; nombre: string; descripcion?: string | null; historia?: string | null; clave?: string;
  fecha_inicio: string; fecha_cierre: string; fecha_resultados: string;
  empresas?: number[]; auto?: { n: number; dias: number };
  monto_inicial?: number; aporte_semanal?: number; acciones?: unknown[];
  con_magnitud?: boolean; indicadores?: string[];
}

// empresas más volátiles (desv. est. de retornos diarios) en la ventana
async function topVolatiles(n: number, dias: number): Promise<number[]> {
  const filas = await AppDataSource.query(
    `WITH ret AS (
       SELECT empresa_id, cierre / NULLIF(LAG(cierre) OVER (PARTITION BY empresa_id ORDER BY fecha), 0) - 1 AS r
       FROM precio WHERE fecha >= (SELECT max(fecha) FROM precio) - $1::int
     )
     SELECT e.rut FROM ret JOIN empresa e ON e.id = ret.empresa_id
     WHERE ret.r IS NOT NULL AND e.rut < 99000000
     GROUP BY e.rut HAVING count(ret.r) >= 5
     ORDER BY stddev_samp(ret.r) DESC NULLS LAST LIMIT $2`,
    [dias, n],
  );
  return filas.map((f: { rut: number }) => f.rut);
}

// empresas que publican estados financieros, por reporte más reciente
async function empresasQueReportan(n: number): Promise<number[]> {
  const filas = await AppDataSource.query(
    `SELECT e.rut, max(r.fecha_cierre) AS ult
     FROM empresa e JOIN reporte r ON r.empresa_id = e.id
     WHERE e.rut < 99000000
     GROUP BY e.rut ORDER BY ult DESC LIMIT $1`,
    [n],
  );
  return filas.map((f: { rut: number }) => f.rut);
}

export async function crearEventoInterno(b: CrearEventoOpts): Promise<Evento> {
  const tipo = Number(b.tipo);
  if (![1, 2, 3].includes(tipo)) throw new Error('tipo inválido (1, 2 o 3)');
  if (!b.nombre || !b.fecha_inicio || !b.fecha_cierre || !b.fecha_resultados) throw new Error('faltan nombre o fechas');
  if (!(b.fecha_inicio <= b.fecha_cierre && b.fecha_cierre <= b.fecha_resultados)) throw new Error('las fechas deben cumplir inicio ≤ cierre ≤ resultados');

  let ruts: number[] = Array.isArray(b.empresas) ? b.empresas.map(Number) : [];
  if (ruts.length === 0 && b.auto) {
    ruts = await topVolatiles(Math.min(30, Math.max(1, Number(b.auto.n) || 5)), Math.min(365, Math.max(5, Number(b.auto.dias) || 30)));
  }

  let config: Record<string, unknown>;
  if (tipo === 1) {
    config = { monto_inicial: Number(b.monto_inicial ?? 1000000), aporte_semanal: Number(b.aporte_semanal ?? 0), acciones: Array.isArray(b.acciones) ? b.acciones : [] };
  } else if (tipo === 2) {
    if (ruts.length < 2) throw new Error('T2 necesita al menos 2 empresas');
    config = { empresas: ruts, con_magnitud: b.con_magnitud !== false };
  } else {
    if (ruts.length < 1) throw new Error('T3 necesita al menos 1 empresa');
    config = { empresas: ruts, indicadores: Array.isArray(b.indicadores) && b.indicadores.length ? b.indicadores : ['activos', 'utilidad', 'patrimonio'] };
  }

  const base = (b.clave || b.nombre).toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'evento';
  const repo = AppDataSource.getRepository(Evento);
  let clave = base; let i = 1;
  while (await repo.findOne({ where: { clave } })) { clave = `${base}_${i++}`; }

  return repo.save(repo.create({
    clave, tipo, nombre: b.nombre, descripcion: b.descripcion ?? null, historia: b.historia ?? null,
    config, fechaInicio: b.fecha_inicio, fechaCierre: b.fecha_cierre, fechaResultados: b.fecha_resultados, activo: true,
  }));
}

// ==================== Tareas automáticas de creación =======================
function sumar(fecha: Date, n: number): Date { const d = new Date(fecha); d.setDate(d.getDate() + n); return d; }

// T2 (Adivinación): se llama 2 veces al mes. Toma las empresas más volátiles.
export async function jobCrearT2(): Promise<string | null> {
  const hoy = new Date();
  const inicioISO = hoyISO(hoy);
  // evita duplicar si ya se creó un T2 hoy
  const yaHoy = await AppDataSource.getRepository(Evento).findOne({ where: { tipo: 2, fechaInicio: inicioISO } });
  if (yaHoy) return null;
  const ruts = await topVolatiles(6, 30);
  if (ruts.length < 2) return null;
  const ev = await crearEventoInterno({
    tipo: 2, nombre: `Temporada de Adivinación · ${inicioISO}`,
    fecha_inicio: inicioISO, fecha_cierre: hoyISO(sumar(hoy, 14)), fecha_resultados: hoyISO(sumar(hoy, 16)),
    empresas: ruts, con_magnitud: true,
  });
  return ev.clave;
}

// T1 (Inversión temporal): se llama 1 vez al mes. Torneo de inversión de ~1 mes
// con las empresas más volátiles. Idempotente por clave t1_mensual_<año>_<mes>.
export async function jobCrearT1(): Promise<string | null> {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const clave = `t1_mensual_${anio}_${mes}`;
  const repo = AppDataSource.getRepository(Evento);
  if (await repo.findOne({ where: { clave } })) return null; // ya existe este mes
  const ruts = await topVolatiles(8, 30);
  if (ruts.length < 1) return null;
  const ev = await crearEventoInterno({
    tipo: 1, clave, nombre: `Torneo de Inversión · ${hoyISO(hoy)}`,
    descripcion: 'Invierte tu capital virtual durante el mes y compite por el mejor rendimiento.',
    fecha_inicio: hoyISO(hoy), fecha_cierre: hoyISO(sumar(hoy, 28)), fecha_resultados: hoyISO(sumar(hoy, 30)),
    acciones: ruts, monto_inicial: 1000000, aporte_semanal: 0,
  });
  return ev.clave;
}

// Ventanas trimestrales aproximadas en que salen los estados (mes, día).
// Ajustables: son estimaciones de cuándo la mayoría de emisores publica.
const VENTANAS_T3 = [
  { mes: 3, dia: 1, label: 'q4', nombre: 'Estados anuales' },
  { mes: 5, dia: 30, label: 'q1', nombre: '1er trimestre' },
  { mes: 8, dia: 29, label: 'q2', nombre: '2º trimestre' },
  { mes: 11, dia: 29, label: 'q3', nombre: '3er trimestre' },
];

// T3 (Predicción): se llama a diario. Abre el evento ~1 mes antes de cada
// ventana de estados, una sola vez por ventana/año (idempotente por clave).
export async function jobCrearT3(): Promise<string | null> {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const repo = AppDataSource.getRepository(Evento);
  for (const v of VENTANAS_T3) {
    const salida = new Date(anio, v.mes - 1, v.dia);
    const inicio = sumar(salida, -30);
    if (hoy >= inicio && hoy < salida) {
      const clave = `pred_${anio}_${v.label}`;
      if (await repo.findOne({ where: { clave } })) continue; // ya creado esta ventana
      const ruts = await empresasQueReportan(12);
      if (ruts.length < 1) continue;
      const ev = await crearEventoInterno({
        tipo: 3, clave,
        nombre: `Temporada de Predicción · ${v.nombre} ${anio}`,
        fecha_inicio: hoyISO(inicio), fecha_cierre: hoyISO(salida), fecha_resultados: hoyISO(sumar(salida, 7)),
        empresas: ruts,
      });
      return ev.clave;
    }
  }
  return null;
}
