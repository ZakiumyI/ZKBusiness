import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { api, setToken } from '../api';
import type { Usuario } from '../types';
import { RolModal } from './RolModal';
import { Terminos } from './Terminos';

const inputCls = 'w-full rounded-lg border border-steel-800 bg-graphite-900 px-4 py-2.5 text-sm placeholder:text-ink-faint focus:border-accent focus:outline-none';
const PAISES = ['Chile', 'Argentina', 'Perú', 'Colombia', 'México', 'España', 'Estados Unidos', 'Otro'];

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-ink-faint">{label}</span>
      {children}
    </label>
  );
}

export function Login({ onAuth }: { onAuth: (u: Usuario) => void }) {
  const [modo, setModo] = useState<'login' | 'registro'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [pais, setPais] = useState('Chile');
  const [nacimiento, setNacimiento] = useState('');
  const [apodo, setApodo] = useState('');
  const [acepta, setAcepta] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [rolAbierto, setRolAbierto] = useState(false);
  const [terminos, setTerminos] = useState(false);

  const [apodoEstado, setApodoEstado] = useState<{ ok: boolean; motivo?: string } | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (modo !== 'registro' || apodo.trim().length < 3) { setApodoEstado(null); return; }
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      api.checkApodo(apodo.trim())
        .then((r) => setApodoEstado({ ok: r.disponible, motivo: r.motivo }))
        .catch(() => setApodoEstado(null));
    }, 400);
  }, [apodo, modo]);

  const login = async () => {
    setError(null); setCargando(true);
    try {
      const r = await api.login(email, password);
      setToken(r.token); onAuth(r.usuario);
    } catch {
      setError('Correo o contraseña incorrectos.');
    } finally { setCargando(false); }
  };

  const continuarRegistro = () => {
    setError(null);
    if (!nombre.trim() || !apellido.trim()) return setError('Ingresa tu nombre y apellido.');
    if (!nacimiento) return setError('Ingresa tu fecha de nacimiento.');
    if (apodo.trim().length < 3) return setError('El apodo debe tener al menos 3 caracteres.');
    if (apodoEstado && !apodoEstado.ok) return setError(apodoEstado.motivo ?? 'Ese apodo no está disponible.');
    if (!email.trim()) return setError('Ingresa tu correo.');
    if (password.length < 6) return setError('La contraseña debe tener al menos 6 caracteres.');
    if (!acepta) return setError('Debes aceptar los términos y condiciones.');
    setRolAbierto(true);
  };

  const crearCuenta = async (rol: string, conocimiento: string) => {
    setError(null); setCargando(true);
    try {
      const r = await api.register({
        email: email.trim(), password,
        nombre: nombre.trim(), apellido: apellido.trim(), pais,
        fecha_nacimiento: nacimiento, apodo: apodo.trim(), rol, conocimiento,
      });
      setToken(r.token); onAuth(r.usuario);
    } catch (e) {
      setRolAbierto(false);
      setError(e instanceof Error ? e.message : 'No se pudo crear la cuenta.');
    } finally { setCargando(false); }
  };

  return (
    <div className="grid min-h-screen place-items-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="font-display text-3xl font-semibold tracking-tight">ZK<span className="text-accent">B</span></div>
          <p className="mt-1 text-sm text-ink-muted">Simulador de la Bolsa de Santiago</p>
        </div>

        {modo === 'login' ? (
          <div className="space-y-3">
            <Campo label="Correo">
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="tucorreo@ejemplo.cl" className={inputCls} />
            </Campo>
            <Campo label="Contraseña">
              <input value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && login()} type="password" placeholder="••••••••" className={inputCls} />
            </Campo>
            {error && <p className="text-sm text-down">{error}</p>}
            <button onClick={login} disabled={cargando}
              className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-graphite-950 transition-opacity hover:opacity-90 disabled:opacity-50">
              {cargando ? '…' : 'Entrar'}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <Campo label="Nombre">
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Tu nombre" className={inputCls} />
            </Campo>
            <Campo label="Apellido">
              <input value={apellido} onChange={(e) => setApellido(e.target.value)} placeholder="Tu apellido" className={inputCls} />
            </Campo>
            <Campo label="País">
              <select value={pais} onChange={(e) => setPais(e.target.value)} className={inputCls + ' text-ink'}>
                {PAISES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </Campo>
            <Campo label="Fecha de nacimiento">
              <input value={nacimiento} onChange={(e) => setNacimiento(e.target.value)} type="date" className={inputCls + ' text-ink'} />
            </Campo>
            <Campo label="Apodo (único)">
              <div className="relative">
                <input value={apodo} onChange={(e) => setApodo(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))} placeholder="Cómo te verán los demás" className={inputCls + ' pr-9'} />
                {apodoEstado && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2">
                    {apodoEstado.ok ? <Check size={16} className="text-up" /> : <X size={16} className="text-down" />}
                  </span>
                )}
              </div>
              {apodoEstado && !apodoEstado.ok && apodoEstado.motivo && <span className="mt-1 block text-xs text-down">{apodoEstado.motivo}</span>}
              {apodoEstado?.ok && <span className="mt-1 block text-xs text-up">Apodo disponible.</span>}
            </Campo>
            <Campo label="Correo">
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="tucorreo@ejemplo.cl" className={inputCls} />
            </Campo>
            <Campo label="Contraseña">
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Mínimo 6 caracteres" className={inputCls} />
            </Campo>

            {/* términos y condiciones */}
            <label className="flex cursor-pointer items-start gap-2.5 pt-1">
              <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#5FD0C4]" />
              <span className="text-xs text-ink-muted">
                Acepto los{' '}
                <button type="button" onClick={() => setTerminos(true)} className="text-accent underline underline-offset-2 hover:opacity-80">
                  términos y condiciones
                </button>.
              </span>
            </label>

            {error && <p className="text-sm text-down">{error}</p>}

            <button onClick={continuarRegistro} disabled={cargando || !acepta}
              className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-graphite-950 transition-opacity hover:opacity-90 disabled:opacity-40"
              title={!acepta ? 'Debes aceptar los términos y condiciones' : undefined}>
              {cargando ? '…' : 'Continuar'}
            </button>
          </div>
        )}

        <button onClick={() => { setModo(modo === 'login' ? 'registro' : 'login'); setError(null); }}
          className="mt-5 w-full text-center text-sm text-ink-muted hover:text-ink">
          {modo === 'login' ? '¿No tienes cuenta? Crear una' : '¿Ya tienes cuenta? Entrar'}
        </button>
      </div>

      {rolAbierto && <RolModal onListo={crearCuenta} onAtras={() => setRolAbierto(false)} enviando={cargando} />}
      {terminos && <Terminos onClose={() => setTerminos(false)} />}
    </div>
  );
}
