import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { Usuario } from '../entities/Usuario';
import { hashPassword, verifyPassword, signToken } from '../auth';

export const authRouter = Router();

// edad a partir de la fecha de nacimiento (YYYY-MM-DD)
export function edadDe(fechaNac: string | null): number | null {
  if (!fechaNac) return null;
  const n = new Date(String(fechaNac).slice(0, 10) + 'T00:00:00');
  if (Number.isNaN(n.getTime())) return null;
  const hoy = new Date();
  let edad = hoy.getFullYear() - n.getFullYear();
  const m = hoy.getMonth() - n.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < n.getDate())) edad--;
  return edad;
}

// filtro básico de lenguaje ofensivo en el apodo (extensible)
const OFENSIVAS = [
  'puta', 'puto', 'mierda', 'conchetumadre', 'ctm', 'weon', 'wea', 'maricon', 'maraco',
  'culiao', 'culia', 'pico', 'chucha', 'zorra', 'perra', 'verga', 'pendejo', 'cabron',
  'nazi', 'hitler', 'violador', 'pedofilo', 'fuck', 'shit', 'bitch', 'nigger', 'faggot',
];
export function apodoOfensivo(apodo: string): boolean {
  const n = apodo.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return OFENSIVAS.some((p) => n.includes(p));
}

// forma pública del usuario (sin hash), con edad calculada
export function perfilPublico(u: Usuario) {
  return {
    id: u.id, email: u.email, nombre: u.nombre, apellido: u.apellido,
    apodo: u.apodo, icono: u.icono, pais: u.pais,
    fechaNacimiento: u.fechaNacimiento, edad: edadDe(u.fechaNacimiento),
    rol: u.rol, conocimiento: u.conocimiento,
  };
}

// GET /auth/apodo?valor=xxx  -> { disponible, motivo? }  (validación en vivo)
authRouter.get('/apodo', async (req, res) => {
  const valor = String(req.query.valor ?? '').trim();
  if (valor.length < 3 || valor.length > 20) { res.json({ disponible: false, motivo: 'Entre 3 y 20 caracteres.' }); return; }
  if (!/^[a-zA-Z0-9_]+$/.test(valor)) { res.json({ disponible: false, motivo: 'Solo letras, números y guion bajo.' }); return; }
  if (apodoOfensivo(valor)) { res.json({ disponible: false, motivo: 'Ese apodo no está permitido.' }); return; }
  const existe = await AppDataSource.getRepository(Usuario)
    .createQueryBuilder('u').where('lower(u.apodo) = lower(:v)', { v: valor }).getOne();
  res.json({ disponible: !existe, motivo: existe ? 'Ese apodo ya está en uso.' : undefined });
});

// POST /auth/register
// { email, password, nombre, apellido, pais, fecha_nacimiento, apodo, icono?, rol?, conocimiento? }
authRouter.post('/register', async (req, res) => {
  const b = req.body ?? {};
  const email = (b.email ?? '').trim();
  const password = b.password ?? '';
  const nombre = (b.nombre ?? '').trim();
  const apellido = (b.apellido ?? '').trim();
  const pais = (b.pais ?? '').trim();
  const fechaNac = (b.fecha_nacimiento ?? b.fechaNacimiento ?? '').trim();
  const apodo = (b.apodo ?? '').trim();

  if (!email || !password) { res.status(400).json({ error: 'Correo y contraseña son obligatorios.' }); return; }
  if (String(password).length < 6) { res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' }); return; }
  if (!nombre || !apellido) { res.status(400).json({ error: 'Nombre y apellido son obligatorios.' }); return; }
  if (!pais) { res.status(400).json({ error: 'El país es obligatorio.' }); return; }
  if (!apodo) { res.status(400).json({ error: 'El apodo es obligatorio.' }); return; }
  if (apodo.length < 3 || apodo.length > 20 || !/^[a-zA-Z0-9_]+$/.test(apodo)) {
    res.status(400).json({ error: 'Apodo inválido: 3-20 caracteres, solo letras, números y guion bajo.' }); return;
  }
  if (apodoOfensivo(apodo)) { res.status(400).json({ error: 'Ese apodo no está permitido.' }); return; }

  const edad = edadDe(fechaNac);
  if (fechaNac && (edad == null || edad < 0 || edad > 120)) { res.status(400).json({ error: 'Fecha de nacimiento inválida.' }); return; }

  const repo = AppDataSource.getRepository(Usuario);
  if (await repo.findOne({ where: { email } })) { res.status(409).json({ error: 'Ese correo ya está registrado.' }); return; }
  const apodoEnUso = await repo.createQueryBuilder('u').where('lower(u.apodo) = lower(:v)', { v: apodo }).getOne();
  if (apodoEnUso) { res.status(409).json({ error: 'Ese apodo ya está en uso.' }); return; }

  const usuario = repo.create({
    email, passwordHash: await hashPassword(password),
    nombre, apellido, pais, apodo,
    fechaNacimiento: fechaNac || null, edad,
    icono: b.icono ?? null, rol: b.rol ?? null, conocimiento: b.conocimiento ?? null,
    ultimoLogin: new Date().toISOString(),
  });
  await repo.save(usuario);
  res.status(201).json({ token: signToken(usuario.id), usuario: perfilPublico(usuario) });
});

// POST /auth/login  { email, password }
authRouter.post('/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) { res.status(400).json({ error: 'Correo y contraseña son obligatorios.' }); return; }
  const repo = AppDataSource.getRepository(Usuario);
  const usuario = await repo.findOne({ where: { email: String(email).trim() } });
  if (!usuario || !(await verifyPassword(password, usuario.passwordHash))) {
    res.status(401).json({ error: 'Credenciales inválidas.' }); return;
  }
  usuario.ultimoLogin = new Date().toISOString();  // marca invisible de último login
  await repo.save(usuario);
  res.json({ token: signToken(usuario.id), usuario: perfilPublico(usuario) });
});
