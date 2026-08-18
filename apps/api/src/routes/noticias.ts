import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { Noticia } from '../entities/Noticia';
import { NoticiaGuardada } from '../entities/NoticiaGuardada';
import { Carpeta } from '../entities/Carpeta';
import { Empresa } from '../entities/Empresa';
import { FollowEmpresa } from '../entities/FollowEmpresa';
import { FollowRubro } from '../entities/FollowRubro';
import { authMiddleware, AuthedRequest } from '../auth';

export const noticiasRouter = Router();
noticiasRouter.use(authMiddleware);

// GET /noticias -> feed: primero las empresas que sigo, luego mis rubros, luego el resto.
noticiasRouter.get('/', async (req: AuthedRequest, res) => {
  const noticias = await AppDataSource.getRepository(Noticia).find({
    where: { categoria: 'empresa' },
    order: { fecha: 'DESC', id: 'DESC' },
    take: 300,
  });
  const empresas = await AppDataSource.getRepository(Empresa).find();
  const nombre = new Map(empresas.map((e) => [e.id, e.razonSocial]));
  const sectorDe = new Map(empresas.map((e) => [e.id, e.sector]));

  const follows = await AppDataSource.getRepository(FollowEmpresa).find({ where: { usuarioId: req.userId! } });
  const seguidas = new Set(follows.map((f) => f.empresaId));
  const followsRubro = await AppDataSource.getRepository(FollowRubro).find({ where: { usuarioId: req.userId! } });
  const rubrosSeguidos = new Set(followsRubro.map((f) => f.sector));
  const guardadas = await AppDataSource.getRepository(NoticiaGuardada).find({ where: { usuarioId: req.userId! } });
  const guardadaSet = new Set(guardadas.map((g) => g.noticiaId));

  const items = noticias.map((n) => {
    const eid = n.empresaId ?? '';
    const sector = sectorDe.get(eid) ?? null;
    return {
      id: n.id,
      empresaId: eid,
      razonSocial: nombre.get(eid) ?? '',
      sector,
      fuente: n.fuente,
      fecha: n.fecha,
      titulo: n.titulo,
      url: n.url,
      resumen: n.resumen,
      imagen: n.imagen,
      seguida: seguidas.has(eid),
      rubroSeguido: sector !== null && rubrosSeguidos.has(sector),
      guardada: guardadaSet.has(n.id),
    };
  });
  // seguidas primero, luego rubros seguidos, luego el resto (estable: mantiene la fecha)
  items.sort((a, b) => (Number(b.seguida) - Number(a.seguida)) || (Number(b.rubroSeguido) - Number(a.rubroSeguido)));
  res.json(items);
});

// GET /noticias/macro?categoria=nacional|internacional -> prensa económica
noticiasRouter.get('/macro', async (req: AuthedRequest, res) => {
  const cat = req.query.categoria ? String(req.query.categoria) : null;
  const qb = AppDataSource.getRepository(Noticia).createQueryBuilder('n')
    .where("n.categoria <> 'empresa'");
  if (cat) qb.andWhere('n.categoria = :cat', { cat });
  const noticias = await qb.orderBy('n.fecha', 'DESC').addOrderBy('n.id', 'DESC').take(150).getMany();

  const guardadas = await AppDataSource.getRepository(NoticiaGuardada).find({ where: { usuarioId: req.userId! } });
  const guardadaSet = new Set(guardadas.map((g) => g.noticiaId));
  res.json(noticias.map((n) => ({
    id: n.id, fuente: n.fuente, categoria: n.categoria, fecha: n.fecha,
    titulo: n.titulo, resumen: n.resumen, imagen: n.imagen, url: n.url, guardada: guardadaSet.has(n.id),
  })));
});

// GET /noticias/carpetas -> carpetas del usuario con conteo
noticiasRouter.get('/carpetas', async (req: AuthedRequest, res) => {
  const carpetas = await AppDataSource.getRepository(Carpeta).find({ where: { usuarioId: req.userId! }, order: { id: 'ASC' } });
  const guardadas = await AppDataSource.getRepository(NoticiaGuardada).find({ where: { usuarioId: req.userId! } });
  const conteo = new Map<string, number>();
  for (const g of guardadas) if (g.carpetaId) conteo.set(g.carpetaId, (conteo.get(g.carpetaId) ?? 0) + 1);
  res.json({
    total: guardadas.length,
    carpetas: carpetas.map((c) => ({ id: c.id, nombre: c.nombre, cuenta: conteo.get(c.id) ?? 0 })),
  });
});

// POST /noticias/carpetas { nombre }
noticiasRouter.post('/carpetas', async (req: AuthedRequest, res) => {
  const nombre = String(req.body?.nombre ?? '').trim();
  if (!nombre) { res.status(400).json({ error: 'nombre requerido' }); return; }
  const repo = AppDataSource.getRepository(Carpeta);
  const carpeta = await repo.save(repo.create({ usuarioId: req.userId!, nombre }));
  res.status(201).json({ id: carpeta.id, nombre: carpeta.nombre, cuenta: 0 });
});

// DELETE /noticias/carpetas/:id
noticiasRouter.delete('/carpetas/:id', async (req: AuthedRequest, res) => {
  await AppDataSource.getRepository(Carpeta).delete({ id: req.params.id, usuarioId: req.userId! });
  res.status(204).end();
});

// GET /noticias/guardadas?carpeta=ID -> guardadas (opcionalmente por carpeta)
noticiasRouter.get('/guardadas', async (req: AuthedRequest, res) => {
  const guardadas = await AppDataSource.getRepository(NoticiaGuardada).find({ where: { usuarioId: req.userId! } });
  const carpetaFiltro = req.query.carpeta ? String(req.query.carpeta) : null;
  const filtradas = carpetaFiltro ? guardadas.filter((g) => g.carpetaId === carpetaFiltro) : guardadas;
  const ids = filtradas.map((g) => g.noticiaId);
  if (ids.length === 0) { res.json([]); return; }
  const carpetaDe = new Map(filtradas.map((g) => [g.noticiaId, g.carpetaId]));
  const noticias = await AppDataSource.getRepository(Noticia).findByIds(ids);
  const empresas = await AppDataSource.getRepository(Empresa).find();
  const nombre = new Map(empresas.map((e) => [e.id, e.razonSocial]));
  const sectorDe = new Map(empresas.map((e) => [e.id, e.sector]));
  res.json(noticias
    .sort((a, b) => (a.fecha < b.fecha ? 1 : -1))
    .map((n) => ({
      id: n.id, empresaId: n.empresaId, razonSocial: nombre.get(n.empresaId ?? '') ?? '',
      sector: sectorDe.get(n.empresaId ?? '') ?? null,
      fuente: n.fuente, categoria: n.categoria, resumen: n.resumen, imagen: n.imagen,
      fecha: n.fecha, titulo: n.titulo, url: n.url,
      seguida: false, rubroSeguido: false, guardada: true, carpetaId: carpetaDe.get(n.id) ?? null,
    })));
});

// POST /noticias/:id/guardar  { carpetaId? }
noticiasRouter.post('/:id/guardar', async (req: AuthedRequest, res) => {
  const repo = AppDataSource.getRepository(NoticiaGuardada);
  const carpetaId = req.body?.carpetaId ? String(req.body.carpetaId) : null;
  const existe = await repo.findOne({ where: { usuarioId: req.userId!, noticiaId: req.params.id } });
  if (existe) { existe.carpetaId = carpetaId; await repo.save(existe); }
  else await repo.save(repo.create({ usuarioId: req.userId!, noticiaId: req.params.id, carpetaId }));
  res.status(204).end();
});

// DELETE /noticias/:id/guardar
noticiasRouter.delete('/:id/guardar', async (req: AuthedRequest, res) => {
  await AppDataSource.getRepository(NoticiaGuardada).delete({ usuarioId: req.userId!, noticiaId: req.params.id });
  res.status(204).end();
});
