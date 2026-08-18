import { Router } from 'express';
import { In } from 'typeorm';
import { AppDataSource } from '../data-source';
import { hoyISO } from '../fechas';
import { Mision } from '../entities/Mision';
import { MisionProgreso } from '../entities/MisionProgreso';
import { Cartera } from '../entities/Cartera';
import { Transaccion } from '../entities/Transaccion';
import { Posicion } from '../entities/Posicion';
import { Empresa } from '../entities/Empresa';
import { Precio } from '../entities/Precio';
import { EventoPuntaje } from '../entities/EventoPuntaje';
import { EventoParticipacion } from '../entities/EventoParticipacion';
import { ImpulsoSaldo } from '../entities/ImpulsoSaldo';
import { otorgarPuntos, totalExp, totalHabilidad, nivelDeExp } from './puntaje';
import { authMiddleware, AuthedRequest } from '../auth';

export const misionesRouter = Router();
misionesRouter.use(authMiddleware);


// Reinicio semanal: lunes a las 02:00 (hora local del servidor). Restamos el
// offset al "ahora" para que el corte de semana caiga a esa hora, no a medianoche.
const RESET_HORA = 2;
const ahoraReset = () => new Date(Date.now() - RESET_HORA * 3600 * 1000);

// fecha YYYY-MM-DD en hora LOCAL (consistente con getDay/getDate; evita saltos por UTC)
function fechaLocalISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function lunesISO(): string {
  const d = ahoraReset();
  const dow = (d.getDay() + 6) % 7; // 0 = lunes
  d.setDate(d.getDate() - dow);
  return fechaLocalISO(d);
}

function semanaISO(): string {
  const d = ahoraReset();
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow + 3); // jueves de la semana
  const week1 = new Date(d.getFullYear(), 0, 4);
  const wk = 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
  return `${d.getFullYear()}-W${String(wk).padStart(2, '0')}`;
}

async function ultimoCierre(empresaId: string): Promise<number | null> {
  const p = await AppDataSource.getRepository(Precio).findOne({ where: { empresaId }, order: { fecha: 'DESC' } });
  return p ? Number(p.cierre) : null;
}

// métricas que el motor ya sabe medir hoy (el resto se activa más adelante)
const MEDIBLES = new Set([
  'noticias_leidas', 'lecturas', 'dias_conectado', 'conexiones', 'ventas', 'ventas_ganadoras',
  'operaciones', 'compras', 'compra_maxima', 'empresas_distintas', 'sectores_distintos',
  'valor_activos', 'nivel_inversor', 'habilidad', 'torneos',
]);

// suma impulsos (coin) al saldo del usuario, creándolo si no existe
async function sumarImpulsos(uid: string, n: number): Promise<void> {
  if (n <= 0) return;
  const repo = AppDataSource.getRepository(ImpulsoSaldo);
  let s = await repo.findOne({ where: { usuarioId: uid } });
  if (!s) s = repo.create({ usuarioId: uid, saldo: '0', maximo: '0', ultimoBono: null });
  const nuevo = Number(s.saldo) + n;
  s.saldo = String(nuevo);
  if (nuevo > Number(s.maximo)) s.maximo = String(nuevo);
  await repo.save(s);
}

// mide la métrica de una misión para un usuario, respetando su ventana
async function medir(uid: string, cartera: Cartera | null, m: Mision): Promise<number> {
  const desde = m.ventana === 'semana' ? lunesISO() : m.ventana === 'temporada' ? (m.inicio ?? '1900-01-01') : null;

  const contarEv = async (cond: string) => {
    let qb = AppDataSource.getRepository(EventoPuntaje)
      .createQueryBuilder('e').where('e.usuarioId = :u', { u: uid }).andWhere(cond);
    if (desde) qb = qb.andWhere('e.fecha >= :d', { d: desde });
    return qb.getCount();
  };

  switch (m.metrica) {
    case 'lecturas': return contarEv("e.tipo = 'lectura'");
    case 'noticias_leidas': return contarEv("e.tipo = 'lectura'");
    case 'conexiones': return contarEv("e.tipo = 'conexion'");
    case 'dias_conectado': return contarEv("e.tipo = 'conexion'");
    case 'ventas': return contarEv("e.tipo = 'venta'");
    case 'ventas_ganadoras': return contarEv("e.tipo = 'venta' AND e.puntos > 0");
    case 'nivel_inversor': return nivelDeExp(await totalExp(uid)).nivel;
    case 'habilidad': return Math.max(0, Math.round(await totalHabilidad(uid)));
  }

  // torneos: cantidad de eventos en que participó
  if (m.metrica === 'torneos') {
    let qb = AppDataSource.getRepository(EventoParticipacion)
      .createQueryBuilder('p').where('p.usuarioId = :u', { u: uid });
    return qb.getCount();
  }

  if (!cartera) return 0;
  const txRepo = AppDataSource.getRepository(Transaccion);

  if (m.metrica === 'compras') {
    let qb = txRepo.createQueryBuilder('t').where("t.carteraId = :c AND t.tipo = 'compra'", { c: cartera.id });
    if (desde) qb = qb.andWhere('t.fecha >= :d', { d: desde });
    return qb.getCount();
  }
  if (m.metrica === 'operaciones') {
    let qb = txRepo.createQueryBuilder('t').where('t.carteraId = :c', { c: cartera.id });
    if (desde) qb = qb.andWhere('t.fecha >= :d', { d: desde });
    return qb.getCount();
  }
  if (m.metrica === 'compra_maxima') {
    let qb = txRepo.createQueryBuilder('t').select('COALESCE(MAX(t.monto),0)', 'mx')
      .where("t.carteraId = :c AND t.tipo = 'compra'", { c: cartera.id });
    if (desde) qb = qb.andWhere('t.fecha >= :d', { d: desde });
    const { mx } = await qb.getRawOne();
    return Number(mx);
  }

  // métricas de tenencia actual (sin ventana)
  const posiciones = await AppDataSource.getRepository(Posicion).find({ where: { carteraId: cartera.id } });
  const activas = posiciones.filter((p) => Number(p.cantidad) > 0);
  if (m.metrica === 'empresas_distintas') return activas.length;
  if (m.metrica === 'sectores_distintos') {
    if (activas.length === 0) return 0;
    const empresas = await AppDataSource.getRepository(Empresa).find({ where: { id: In(activas.map((p) => p.empresaId)) } });
    return new Set(empresas.map((e) => e.sector).filter(Boolean)).size;
  }
  if (m.metrica === 'valor_activos') {
    let v = 0;
    for (const p of activas) {
      const pr = await ultimoCierre(p.empresaId);
      if (pr) v += Number(p.cantidad) * pr;
    }
    return v;
  }
  return 0;
}

// GET /misiones -> lista con progreso; completa y otorga EXP al alcanzar el objetivo
misionesRouter.get('/', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const hoy = hoyISO();
  const semana = semanaISO();
  const cartera = await AppDataSource.getRepository(Cartera).findOne({ where: { usuarioId: uid, tipo: 'principal' } });
  const misiones = await AppDataSource.getRepository(Mision).find({ where: { activa: true }, order: { orden: 'ASC' } });
  const progRepo = AppDataSource.getRepository(MisionProgreso);

  // mide cada métrica una sola vez (se comparte entre los niveles de una familia)
  const cacheValor = new Map<string, number>();
  const valorDe = async (m: Mision): Promise<number> => {
    const k = `${m.metrica}|${m.ventana}`;
    if (!cacheValor.has(k)) cacheValor.set(k, await medir(uid, cartera, m));
    return cacheValor.get(k)!;
  };
  const periodoDe = (m: Mision) => (m.ventana === 'semana' ? semana : '');
  // el frontend agrupa por 'fija'|'semanal'|'temporal'
  const tipoFront = (m: Mision) =>
    m.tipo === 'permanente' ? 'fija'
    : m.tipo === 'temporada' ? 'temporal'
    : m.tipo === 'semanal_bono' ? 'semanal'
    : m.tipo;

  // separar familias (misiones con niveles) de las sueltas (semanales, bono)
  const familias = new Map<string, Mision[]>();
  const sueltas: Mision[] = [];
  for (const m of misiones) {
    if (!MEDIBLES.has(m.metrica)) continue;
    if (m.tipo === 'temporal' && ((m.inicio && hoy < m.inicio) || (m.fin && hoy > m.fin))) continue;
    if (m.base) {
      const arr = familias.get(m.base) ?? [];
      arr.push(m); familias.set(m.base, arr);
    } else sueltas.push(m);
  }

  const salida: unknown[] = [];

  // una entrada por familia: muestra el NIVEL ACTIVO (el más bajo sin canjear)
  for (const [base, niveles] of familias) {
    niveles.sort((a, b) => a.nivel - b.nivel);
    const valor = await valorDe(niveles[0]);
    let completados = 0;
    let activo: Mision | null = null;
    for (const lv of niveles) {
      const prog = await progRepo.findOne({ where: { usuarioId: uid, misionId: lv.id, periodo: periodoDe(lv) } });
      if (prog?.canjeada) { completados++; continue; }
      if (!activo) activo = lv;
    }
    const nivelActivo = activo ?? niveles[niveles.length - 1];
    const todos = completados === niveles.length;
    const objetivo = Number(nivelActivo.objetivo);
    salida.push({
      clave: nivelActivo.clave, base,
      titulo: nivelActivo.titulo, subtitulo: nivelActivo.subtitulo, descripcion: nivelActivo.subtitulo,
      tipo: tipoFront(nivelActivo), modo: nivelActivo.modo, categoria: nivelActivo.categoria, icono: nivelActivo.icono,
      nivel: nivelActivo.nivel, totalNiveles: niveles.length, nivelesCompletados: completados,
      objetivo, valor, progreso: Math.min(valor, objetivo),
      recompensa: { exp: Number(nivelActivo.recompensaExp), impulsos: Number(nivelActivo.recompensaImpulsos), habilidad: Number(nivelActivo.recompensaHabilidad) },
      cumplida: todos ? true : valor >= objetivo,
      canjeada: todos,
      completadaTotal: todos,
      fin: nivelActivo.fin,
    });
  }

  // misiones sueltas (semanales, bono): una entrada cada una
  for (const m of sueltas) {
    const valor = await valorDe(m);
    const objetivo = Number(m.objetivo);
    const prog = await progRepo.findOne({ where: { usuarioId: uid, misionId: m.id, periodo: periodoDe(m) } });
    salida.push({
      clave: m.clave, base: null,
      titulo: m.titulo, subtitulo: m.subtitulo, descripcion: m.descripcion,
      tipo: tipoFront(m), modo: m.modo, categoria: m.categoria, icono: m.icono,
      nivel: 1, totalNiveles: 1, nivelesCompletados: prog?.canjeada ? 1 : 0,
      objetivo, valor, progreso: Math.min(valor, objetivo),
      recompensa: { exp: Number(m.recompensaExp), impulsos: Number(m.recompensaImpulsos), habilidad: Number(m.recompensaHabilidad) },
      cumplida: valor >= objetivo, canjeada: prog?.canjeada ?? false, completadaTotal: prog?.canjeada ?? false,
      fin: m.fin,
    });
  }

  res.json(salida);
});

// POST /misiones/:clave/canjear -> reclama la EXP de una misión cumplida
misionesRouter.post('/:clave/canjear', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const hoy = hoyISO();
  const m = await AppDataSource.getRepository(Mision).findOne({ where: { clave: req.params.clave, activa: true } });
  if (!m) { res.status(404).json({ error: 'misión no existe' }); return; }
  if (m.tipo === 'temporal' && ((m.inicio && hoy < m.inicio) || (m.fin && hoy > m.fin))) {
    res.status(400).json({ error: 'fuera de temporada' }); return;
  }
  const periodo = m.ventana === 'semana' ? semanaISO() : '';
  const progRepo = AppDataSource.getRepository(MisionProgreso);
  const prog = await progRepo.findOne({ where: { usuarioId: uid, misionId: m.id, periodo } });
  if (prog?.canjeada) { res.json({ canjeada: true, yaCanjeada: true }); return; }

  const cartera = await AppDataSource.getRepository(Cartera).findOne({ where: { usuarioId: uid, tipo: 'principal' } });
  const valor = await medir(uid, cartera, m);
  if (valor < Number(m.objetivo)) { res.status(400).json({ error: 'misión no cumplida' }); return; }

  const ahora = new Date();
  await progRepo.save(progRepo.create({
    usuarioId: uid, misionId: m.id, periodo,
    completada: true, completadaEn: ahora, canjeada: true, canjeadaEn: ahora,
  }));
  // recompensas: EXP (nivel inversor), habilidad e impulsos
  const exp = Number(m.recompensaExp);
  const imp = Number((m as { recompensaImpulsos?: string }).recompensaImpulsos ?? 0);
  const hab = Number((m as { recompensaHabilidad?: string }).recompensaHabilidad ?? 0);
  if (exp > 0) await otorgarPuntos(uid, 'mision', exp, `Misión: ${m.titulo}`);
  if (hab > 0) await otorgarPuntos(uid, 'venta', hab, `Misión (habilidad): ${m.titulo}`);
  if (imp > 0) await sumarImpulsos(uid, imp);
  // solo las permanentes otorgan ícono; el resto nunca devuelve uno
  const icono = m.tipo === 'permanente' ? ((m as { icono?: string }).icono ?? null) : null;
  res.json({ canjeada: true, recompensa: { exp, impulsos: imp, habilidad: hab, icono } });
});
