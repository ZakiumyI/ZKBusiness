import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { Mision } from '../entities/Mision';
import { MisionProgreso } from '../entities/MisionProgreso';
import { Usuario } from '../entities/Usuario';
import { authMiddleware, AuthedRequest } from '../auth';

export const iconosRouter = Router();
iconosRouter.use(authMiddleware);

// color del hexágono según el nivel (0 = bloqueado)
const COLORES = ['#3A3F4A', '#E5484D', '#F5B840', '#46A758', '#4CC3E0', '#9B6DDA'];

// GET /iconos -> colección del usuario: cada ícono con su nivel actual, color y rareza
iconosRouter.get('/', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const misionRepo = AppDataSource.getRepository(Mision);

  // familias permanentes (cada una da un ícono), agrupadas por base
  const perms = await misionRepo.find({ where: { tipo: 'permanente' } });
  const familias = new Map<string, {
    icono: string; titulo: string; subtitulo: string | null; niveles: { id: string; nivel: number }[];
  }>();
  for (const m of perms) {
    if (!m.base) continue;
    const f = familias.get(m.base) ?? { icono: m.icono ?? m.base, titulo: m.titulo, subtitulo: m.subtitulo, niveles: [] };
    f.niveles.push({ id: String(m.id), nivel: m.nivel });
    familias.set(m.base, f);
  }

  // misiones canjeadas por el usuario (para saber su nivel en cada familia)
  const canjeadas = await AppDataSource.getRepository(MisionProgreso).find({ where: { usuarioId: uid, canjeada: true } });
  const idsCanjeados = new Set(canjeadas.map((p) => String(p.misionId)));

  // rareza: cuántos usuarios distintos tienen (nivel ≥ 1) cada familia
  const rarezaRows = await AppDataSource.getRepository(MisionProgreso)
    .createQueryBuilder('p')
    .innerJoin(Mision, 'm', 'm.id = p.mision_id')
    .select('m.base', 'base')
    .addSelect('COUNT(DISTINCT p.usuario_id)', 'cnt')
    .where('p.canjeada = true AND m.base IS NOT NULL')
    .groupBy('m.base')
    .getRawMany();
  const rarezaMap = new Map<string, number>(rarezaRows.map((r: { base: string; cnt: string }) => [r.base, Number(r.cnt)]));
  const totalUsuarios = Math.max(1, await AppDataSource.getRepository(Usuario).count());

  const salida = [];
  for (const [base, f] of familias) {
    const nivel = f.niveles
      .filter((lv) => idsCanjeados.has(lv.id))
      .reduce((mx, lv) => Math.max(mx, lv.nivel), 0);
    salida.push({
      clave: f.icono,
      familia: base,
      nombre: f.titulo,
      subtitulo: f.subtitulo,
      archivo: `${f.icono}.png`,
      nivel,
      totalNiveles: f.niveles.length,
      color: COLORES[Math.min(nivel, 5)],
      desbloqueado: nivel > 0,
      rareza: Math.round(((rarezaMap.get(base) ?? 0) / totalUsuarios) * 1000) / 10, // % con un decimal
    });
  }
  // desbloqueados primero, luego por nivel
  salida.sort((a, b) => Number(b.desbloqueado) - Number(a.desbloqueado) || b.nivel - a.nivel);
  res.json(salida);
});
