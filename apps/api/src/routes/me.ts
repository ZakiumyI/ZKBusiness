import { Router } from 'express';
import { In } from 'typeorm';
import { AppDataSource } from '../data-source';
import { Usuario } from '../entities/Usuario';
import { Empresa } from '../entities/Empresa';
import { FollowEmpresa } from '../entities/FollowEmpresa';
import { FollowRubro } from '../entities/FollowRubro';
import { EventoPuntaje } from '../entities/EventoPuntaje';
import { PuntajeDiario } from '../entities/PuntajeDiario';
import { Cartera } from '../entities/Cartera';
import { authMiddleware, AuthedRequest, hashPassword, verifyPassword } from '../auth';
import { perfilPublico, apodoOfensivo } from './auth';

export const meRouter = Router();
meRouter.use(authMiddleware); // todo lo de aquí requiere token

// GET /me
meRouter.get('/', async (req: AuthedRequest, res) => {
  const usuario = await AppDataSource.getRepository(Usuario).findOne({ where: { id: req.userId } });
  if (!usuario) {
    res.status(404).json({ error: 'usuario no encontrado' });
    return;
  }
  res.json(perfilPublico(usuario));
});

// PATCH /me/perfil  { nombre?, apellido?, apodo?, icono?, pais?, rol?, conocimiento? }
meRouter.patch('/perfil', async (req: AuthedRequest, res) => {
  const repo = AppDataSource.getRepository(Usuario);
  const usuario = await repo.findOne({ where: { id: req.userId } });
  if (!usuario) { res.status(404).json({ error: 'usuario no encontrado' }); return; }
  const { nombre, apellido, apodo, icono, pais, rol, conocimiento } = req.body ?? {};
  if (nombre !== undefined) usuario.nombre = nombre || null;
  if (apellido !== undefined) usuario.apellido = apellido || null;
  if (pais !== undefined) usuario.pais = pais || null;
  if (rol !== undefined) usuario.rol = rol || null;
  if (conocimiento !== undefined) usuario.conocimiento = conocimiento || null;
  if (icono !== undefined) usuario.icono = icono || null;
  if (apodo !== undefined && apodo !== usuario.apodo) {
    const v = String(apodo || '').trim();
    if (v) {
      if (v.length < 3 || v.length > 20 || !/^[a-zA-Z0-9_]+$/.test(v) || apodoOfensivo(v)) {
        res.status(400).json({ error: 'Apodo inválido o no permitido.' }); return;
      }
      const enUso = await repo.createQueryBuilder('u').where('lower(u.apodo) = lower(:v) AND u.id <> :id', { v, id: usuario.id }).getOne();
      if (enUso) { res.status(409).json({ error: 'Ese apodo ya está en uso.' }); return; }
    }
    usuario.apodo = v || null;
  }
  await repo.save(usuario);
  res.json(perfilPublico(usuario));
});

// PATCH /me/email  { email, password }  (verifica contraseña actual)
meRouter.patch('/email', async (req: AuthedRequest, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) { res.status(400).json({ error: 'email y contraseña requeridos' }); return; }
  const repo = AppDataSource.getRepository(Usuario);
  const usuario = await repo.findOne({ where: { id: req.userId } });
  if (!usuario || !(await verifyPassword(password, usuario.passwordHash))) {
    res.status(401).json({ error: 'contraseña incorrecta' }); return;
  }
  const otro = await repo.findOne({ where: { email } });
  if (otro && otro.id !== usuario.id) { res.status(409).json({ error: 'ese correo ya está en uso' }); return; }
  usuario.email = email;
  await repo.save(usuario);
  res.json({ email: usuario.email });
});

// PATCH /me/password  { actual, nueva }
meRouter.patch('/password', async (req: AuthedRequest, res) => {
  const { actual, nueva } = req.body ?? {};
  if (!actual || !nueva) { res.status(400).json({ error: 'contraseña actual y nueva requeridas' }); return; }
  if (String(nueva).length < 6) { res.status(400).json({ error: 'la nueva debe tener al menos 6 caracteres' }); return; }
  const repo = AppDataSource.getRepository(Usuario);
  const usuario = await repo.findOne({ where: { id: req.userId } });
  if (!usuario || !(await verifyPassword(actual, usuario.passwordHash))) {
    res.status(401).json({ error: 'contraseña actual incorrecta' }); return;
  }
  usuario.passwordHash = await hashPassword(nueva);
  await repo.save(usuario);
  res.json({ ok: true });
});

// GET /me/estadisticas  -> stats globales de la cuenta
meRouter.get('/estadisticas', async (req: AuthedRequest, res) => {
  const uid = req.userId!;
  const usuario = await AppDataSource.getRepository(Usuario).findOne({ where: { id: uid } });
  const { sum } = await AppDataSource.getRepository(EventoPuntaje)
    .createQueryBuilder('e').select('COALESCE(SUM(e.puntos),0)', 'sum')
    .where('e.usuarioId = :u', { u: uid }).getRawOne();
  const { mejor } = await AppDataSource.getRepository(PuntajeDiario)
    .createQueryBuilder('p').select('MAX(p.rendimientoPct)', 'mejor')
    .where('p.usuarioId = :u', { u: uid }).getRawOne();
  const cartera = await AppDataSource.getRepository(Cartera).findOne({ where: { usuarioId: uid, tipo: 'principal' } });

  res.json({
    inversion: Number(sum),
    mejorRendimiento: mejor !== null ? Number(mejor) : null,
    juegaDesde: cartera?.inicio ?? null,
    miembroDesde: usuario?.creadoEn ?? null,
    torneos: 0, // se llenará cuando exista Retos
  });
});

// GET /me/seguidas  -> empresas y rubros que sigue
meRouter.get('/seguidas', async (req: AuthedRequest, res) => {
  const fe = await AppDataSource.getRepository(FollowEmpresa).find({ where: { usuarioId: req.userId } });
  const fr = await AppDataSource.getRepository(FollowRubro).find({ where: { usuarioId: req.userId } });
  const ids = fe.map((f) => f.empresaId);
  const empresas = ids.length
    ? await AppDataSource.getRepository(Empresa).find({ where: { id: In(ids) } })
    : [];
  res.json({
    empresas: empresas.map((e) => ({ id: e.id, razonSocial: e.razonSocial, sector: e.sector })),
    rubros: fr.map((f) => f.sector),
  });
});

// POST /me/seguir/empresa/:id  (idempotente)
meRouter.post('/seguir/empresa/:id', async (req: AuthedRequest, res) => {
  await AppDataSource.getRepository(FollowEmpresa)
    .createQueryBuilder()
    .insert()
    .values({ usuarioId: req.userId!, empresaId: req.params.id })
    .orIgnore()
    .execute();
  res.status(204).end();
});

// DELETE /me/seguir/empresa/:id
meRouter.delete('/seguir/empresa/:id', async (req: AuthedRequest, res) => {
  await AppDataSource.getRepository(FollowEmpresa)
    .delete({ usuarioId: req.userId!, empresaId: req.params.id });
  res.status(204).end();
});

// POST /me/seguir/rubro/:sector  (idempotente)
meRouter.post('/seguir/rubro/:sector', async (req: AuthedRequest, res) => {
  await AppDataSource.getRepository(FollowRubro)
    .createQueryBuilder()
    .insert()
    .values({ usuarioId: req.userId!, sector: req.params.sector })
    .orIgnore()
    .execute();
  res.status(204).end();
});

// DELETE /me/seguir/rubro/:sector
meRouter.delete('/seguir/rubro/:sector', async (req: AuthedRequest, res) => {
  await AppDataSource.getRepository(FollowRubro)
    .delete({ usuarioId: req.userId!, sector: req.params.sector });
  res.status(204).end();
});
