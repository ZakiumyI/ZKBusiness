import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { hoyISO } from '../fechas';
import { EventoPuntaje } from '../entities/EventoPuntaje';
import { PuntajeDiario } from '../entities/PuntajeDiario';
import { Cartera } from '../entities/Cartera';
import { Posicion } from '../entities/Posicion';
import { Precio } from '../entities/Precio';
import { Noticia } from '../entities/Noticia';
import { Usuario } from '../entities/Usuario';
import { authMiddleware, AuthedRequest } from '../auth';

export const puntajeRouter = Router();
puntajeRouter.use(authMiddleware);

// --- constantes de la fórmula -------------------------------------------
export const PUNTOS_CONEXION = 2;          // 1 vez al día
export const PUNTOS_LECTURA = 1;           // por noticia leída
export const LECTURA_CAP_DIARIO = 5;       // tope de puntos por lectura/día
export const ESCALA_VENTA = 100;           // retorno% * fracción * escala


// --- helpers reutilizables ----------------------------------------------
export async function otorgarPuntos(usuarioId: string, tipo: 'conexion' | 'lectura' | 'venta' | 'mision', puntos: number, detalle: string) {
  const repo = AppDataSource.getRepository(EventoPuntaje);
  await repo.save(repo.create({
    usuarioId, tipo, puntos: puntos.toFixed(4), detalle, fecha: hoyISO(),
  }));
}

async function puntosHoy(usuarioId: string, tipo: string): Promise<number> {
  const { sum } = await AppDataSource.getRepository(EventoPuntaje)
    .createQueryBuilder('e')
    .select('COALESCE(SUM(e.puntos),0)', 'sum')
    .where('e.usuarioId = :u AND e.tipo = :t AND e.fecha = :f', { u: usuarioId, t: tipo, f: hoyISO() })
    .getRawOne();
  return Number(sum);
}

async function totalPuntos(usuarioId: string): Promise<number> {
  const { sum } = await AppDataSource.getRepository(EventoPuntaje)
    .createQueryBuilder('e')
    .select('COALESCE(SUM(e.puntos),0)', 'sum')
    .where('e.usuarioId = :u', { u: usuarioId })
    .getRawOne();
  return Number(sum);
}

// EXP (para niveles): SÓLO contribuciones positivas -> monótona, nunca baja.
// Una operación con pérdida aporta 0 EXP, no negativa.
export async function totalExp(usuarioId: string): Promise<number> {
  const { sum } = await AppDataSource.getRepository(EventoPuntaje)
    .createQueryBuilder('e')
    .select('COALESCE(SUM(GREATEST(e.puntos,0)),0)', 'sum')
    .where('e.usuarioId = :u', { u: usuarioId })
    .getRawOne();
  return Number(sum);
}

// Curva de niveles: alcanzar el nivel n cuesta K*n*(n+1)/2 de EXP (triangular).
export const K_NIVEL = 25;
export function expParaNivel(n: number): number {
  return (K_NIVEL * n * (n + 1)) / 2;
}
export function nivelDeExp(exp: number) {
  const nivel = Math.max(0, Math.floor((-1 + Math.sqrt(1 + (8 * exp) / K_NIVEL)) / 2));
  const inicio = expParaNivel(nivel);
  const siguiente = expParaNivel(nivel + 1);
  return {
    nivel,
    expInicio: inicio,
    expSiguiente: siguiente,
    progreso: siguiente > inicio ? (exp - inicio) / (siguiente - inicio) : 0,
  };
}

// HABILIDAD: suma CON SIGNO de las ventas (gana suma, pierde resta). Mide
// acierto como inversionista, independiente de la constancia. Puede ser negativa.
export async function totalHabilidad(usuarioId: string): Promise<number> {
  const { sum } = await AppDataSource.getRepository(EventoPuntaje)
    .createQueryBuilder('e')
    .select('COALESCE(SUM(e.puntos),0)', 'sum')
    .where("e.usuarioId = :u AND e.tipo = 'venta'", { u: usuarioId })
    .getRawOne();
  return Number(sum);
}

async function estadisticasJugador(usuarioId: string) {
  const r = await AppDataSource.getRepository(EventoPuntaje)
    .createQueryBuilder('e')
    .select("COUNT(*) FILTER (WHERE e.tipo='venta' AND e.puntos>0)", 'gana')
    .addSelect("COUNT(*) FILTER (WHERE e.tipo='venta' AND e.puntos<0)", 'pierde')
    .addSelect("COUNT(*) FILTER (WHERE e.tipo='conexion')", 'dias')
    .addSelect("COUNT(*) FILTER (WHERE e.tipo='lectura')", 'leidas')
    .where('e.usuarioId = :u', { u: usuarioId })
    .getRawOne();
  const gana = Number(r.gana), pierde = Number(r.pierde);
  return {
    ventasGanadoras: gana,
    ventasPerdedoras: pierde,
    winRate: gana + pierde > 0 ? gana / (gana + pierde) : null,
    diasConectado: Number(r.dias),
    noticiasLeidas: Number(r.leidas),
  };
}

async function ultimoCierre(empresaId: string): Promise<number | null> {
  const p = await AppDataSource.getRepository(Precio).findOne({ where: { empresaId }, order: { fecha: 'DESC' } });
  return p ? Number(p.cierre) : null;
}

// rendimiento global sobre lo aportado (neutraliza capital inicial y aportes)
async function rendimientoGlobal(usuarioId: string): Promise<number | null> {
  const cartera = await AppDataSource.getRepository(Cartera).findOne({ where: { usuarioId, tipo: 'principal' } });
  if (!cartera) return null;
  const posiciones = await AppDataSource.getRepository(Posicion).find({ where: { carteraId: cartera.id } });
  let valorPos = 0;
  for (const pos of posiciones) {
    const cantidad = Number(pos.cantidad);
    if (cantidad === 0) continue;
    const precio = await ultimoCierre(pos.empresaId);
    if (precio !== null) valorPos += cantidad * precio;
  }
  const aportado = Number(cartera.aportado);
  if (aportado <= 0) return null;
  const valorTotal = Number(cartera.efectivo) + valorPos;
  return (valorTotal - aportado) / aportado;
}

// GET /puntaje  -> acredita conexión del día, snapshot, y devuelve score + historia
puntajeRouter.get('/', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  // conexión diaria (1 vez al día)
  if (await puntosHoy(uid, 'conexion') === 0) {
    await otorgarPuntos(uid, 'conexion', PUNTOS_CONEXION, 'Conexión del día');
  }
  const puntos = await totalPuntos(uid);
  const rend = await rendimientoGlobal(uid);

  // snapshot del día (upsert)
  const repo = AppDataSource.getRepository(PuntajeDiario);
  const existente = await repo.findOne({ where: { usuarioId: uid, fecha: hoyISO() } });
  if (existente) {
    existente.puntos = puntos.toFixed(4);
    existente.rendimientoPct = rend !== null ? rend.toFixed(6) : null;
    await repo.save(existente);
  } else {
    await repo.save(repo.create({
      usuarioId: uid, fecha: hoyISO(), puntos: puntos.toFixed(4),
      rendimientoPct: rend !== null ? rend.toFixed(6) : null,
    }));
  }

  const historia = await repo.find({ where: { usuarioId: uid }, order: { fecha: 'ASC' } });
  const exp = await totalExp(uid);
  const nv = nivelDeExp(exp);
  const habilidad = await totalHabilidad(uid);
  const stats = await estadisticasJugador(uid);
  res.json({
    puntos,
    exp,
    nivel: nv.nivel,
    expInicio: nv.expInicio,
    expSiguiente: nv.expSiguiente,
    progreso: nv.progreso,
    habilidad,
    rendimientoPct: rend,
    stats,
    historia: historia.map((h) => ({
      fecha: h.fecha,
      puntos: Number(h.puntos),
      rendimientoPct: h.rendimientoPct !== null ? Number(h.rendimientoPct) : null,
    })),
  });
});

// GET /puntaje/ranking?por=nivel|rendimiento -> tabla global + posición propia
puntajeRouter.get('/ranking', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const q = String(req.query.por);
  const por: 'nivel' | 'habilidad' | 'rendimiento' =
    q === 'habilidad' ? 'habilidad' : q === 'rendimiento' ? 'rendimiento' : 'nivel';

  // EXP y HABILIDAD por usuario (una query cada una) + último rendimiento
  const expRows: Array<{ usuario_id: string; exp: string }> = await AppDataSource.query(
    'SELECT usuario_id, COALESCE(SUM(GREATEST(puntos,0)),0) AS exp FROM evento_puntaje GROUP BY usuario_id',
  );
  const habRows: Array<{ usuario_id: string; hab: string }> = await AppDataSource.query(
    "SELECT usuario_id, COALESCE(SUM(puntos),0) AS hab FROM evento_puntaje WHERE tipo='venta' GROUP BY usuario_id",
  );
  const rendRows: Array<{ usuario_id: string; rendimiento_pct: string | null }> = await AppDataSource.query(
    'SELECT DISTINCT ON (usuario_id) usuario_id, rendimiento_pct FROM puntaje_diario ORDER BY usuario_id, fecha DESC',
  );
  const expDe = new Map(expRows.map((r) => [String(r.usuario_id), Number(r.exp)]));
  const habDe = new Map(habRows.map((r) => [String(r.usuario_id), Number(r.hab)]));
  const rendDe = new Map(rendRows.map((r) => [String(r.usuario_id), r.rendimiento_pct !== null ? Number(r.rendimiento_pct) : null]));

  const usuarios = await AppDataSource.getRepository(Usuario).find();
  const entradas = usuarios
    .map((u) => {
      const exp = expDe.get(u.id) ?? 0;
      const habilidad = habDe.get(u.id) ?? 0;
      const rendimiento = rendDe.get(u.id) ?? null;
      return {
        usuarioId: u.id,
        apodo: u.apodo || 'Inversionista',
        icono: u.icono || null,
        exp,
        nivel: nivelDeExp(exp).nivel,
        habilidad,
        rendimiento,
      };
    })
    .filter((e) => e.exp > 0 || e.rendimiento !== null);

  entradas.sort((a, b) => {
    if (por === 'habilidad') return b.habilidad - a.habilidad;
    if (por === 'rendimiento') return (b.rendimiento ?? -Infinity) - (a.rendimiento ?? -Infinity);
    return b.exp - a.exp;
  });

  const total = entradas.length;
  const idx = entradas.findIndex((e) => e.usuarioId === uid);
  const yo = idx >= 0 ? {
    posicion: idx + 1,
    percentil: total > 0 ? (idx + 1) / total : 1, // 0.25 = top 25%
    ...entradas[idx],
  } : null;

  res.json({
    por,
    total,
    top: entradas.slice(0, 20).map((e, i) => ({ posicion: i + 1, ...e })),
    yo,
  });
});

// POST /puntaje/leer/:noticiaId  -> suma por leer, con tope diario
puntajeRouter.post('/leer/:noticiaId', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const noticia = await AppDataSource.getRepository(Noticia).findOne({ where: { id: req.params.noticiaId } });
  if (!noticia) { res.status(404).json({ error: 'noticia no existe' }); return; }
  const yaHoy = await puntosHoy(uid, 'lectura');
  if (yaHoy < LECTURA_CAP_DIARIO) {
    await otorgarPuntos(uid, 'lectura', PUNTOS_LECTURA, `Leyó: ${noticia.titulo.slice(0, 60)}`);
    res.json({ otorgado: PUNTOS_LECTURA });
  } else {
    res.json({ otorgado: 0, motivo: 'tope diario' }); // ya llegó al tope
  }
});
