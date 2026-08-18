import { useEffect, useState } from 'react';
import { LogOut, Pencil, User, Heart } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api, setToken } from '../api';
import type { Usuario, Puntaje, Estadisticas } from '../types';
import { fmtPct } from '../format';
import { iconoSrc, iconoValido, gradienteNivel } from '../iconos';
import { ModalIconos } from './ModalIconos';
import { Galeria } from './Galeria';

const HEX = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';

export function Ajustes({ usuario, onActualizar, onSalir }: {
  usuario: Usuario;
  onActualizar: (u: Usuario) => void;
  onSalir: () => void;
}) {
  const [nombre, setNombre] = useState(usuario.nombre ?? '');
  const [apellido, setApellido] = useState(usuario.apellido ?? '');
  const [apodo, setApodo] = useState(usuario.apodo ?? '');
  const [pais, setPais] = useState(usuario.pais ?? 'Chile');
  const [rol, setRol] = useState(usuario.rol ?? '');
  const [conocimiento, setConocimiento] = useState(usuario.conocimiento ?? '');
  const [icono, setIcono] = useState(usuario.icono ?? '');
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [pickerIcono, setPickerIcono] = useState(false);
  const [editando, setEditando] = useState(false);

  const [puntaje, setPuntaje] = useState<Puntaje | null>(null);
  const [stats, setStats] = useState<Estadisticas | null>(null);
  const [seccion, setSeccion] = useState<'ninguna' | 'clave'>('ninguna');
  const [nivelIcono, setNivelIcono] = useState(0);

  useEffect(() => {
    api.puntaje().then(setPuntaje).catch(() => setPuntaje(null));
    api.estadisticas().then(setStats).catch(() => setStats(null));
    api.iconos().then((lista) => {
      const mio = lista.find((i) => i.clave === (usuario.icono ?? ''));
      setNivelIcono(mio?.nivel ?? 0);
    }).catch(() => setNivelIcono(0));
  }, [usuario.icono]);

  const guardarPerfil = async (iconoNuevo?: string) => {
    setGuardando(true); setGuardado(false);
    try {
      const u = await api.actualizarPerfil({
        nombre: nombre || null, apellido: apellido || null, apodo: apodo || null,
        pais: pais || null, rol: rol || null, conocimiento: conocimiento || null,
        icono: (iconoNuevo ?? icono) || null,
      });
      onActualizar(u); setGuardado(true);
    } finally { setGuardando(false); }
  };

  const fmtFechaNac = (f: string | null) => {
    if (!f) return null;
    const [y, m, d] = f.slice(0, 10).split('-');
    return `${d}-${m}-${y}`;
  };

  return (
    <div className="mx-auto max-w-md">
      {/* avatar + identidad */}
      <div className="mb-6 flex items-center gap-4">
        <button
          onClick={() => setPickerIcono(true)}
          className="relative h-20 w-20 shrink-0 transition-opacity hover:opacity-90"
          title="Cambiar ícono"
        >
          {iconoValido(icono) ? (
            <>
              <div className="absolute inset-0" style={{ clipPath: HEX, background: gradienteNivel(nivelIcono) }} />
              <img src={iconoSrc(icono)} alt="" className="absolute inset-0 m-auto h-14 w-14 object-contain"
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
            </>
          ) : (
            <div className="grid h-full w-full place-items-center rounded-2xl border border-steel-800 bg-graphite-900">
              <User size={34} className="text-ink-faint" />
            </div>
          )}
          <span className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full border border-steel-700 bg-graphite-850 text-ink-muted">
            <Pencil size={12} />
          </span>
        </button>
        <div className="min-w-0">
          <div className="truncate font-display text-xl font-semibold">{usuario.apodo || usuario.nombre || 'Inversor'}</div>
          <div className="truncate text-sm text-ink-muted">{usuario.email}</div>
        </div>
      </div>

      {/* estadísticas globales */}
      {(stats || puntaje) && (
        <div className="mb-6 rounded-2xl border border-steel-800 bg-graphite-900 p-5">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <div className="text-xs uppercase tracking-[0.16em] text-ink-faint">Inversor</div>
              <div className="font-mono text-3xl font-medium text-accent tnum">Nivel {puntaje?.nivel ?? 0}</div>
            </div>
            {puntaje?.rendimientoPct != null && (
              <div className="text-right">
                <div className="text-[11px] text-ink-faint">rendimiento</div>
                <div className={'font-mono text-sm tnum ' + (puntaje.rendimientoPct >= 0 ? 'text-up' : 'text-down')}>{fmtPct(puntaje.rendimientoPct)}</div>
              </div>
            )}
          </div>

          {puntaje && (
            <div className="mb-3">
              <div className="mb-1 flex justify-between text-[11px] text-ink-faint">
                <span>{puntaje.exp.toFixed(0)} EXP</span>
                <span>{puntaje.expSiguiente.toFixed(0)} para nivel {puntaje.nivel + 1}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-graphite-950">
                <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${Math.min(100, Math.max(2, puntaje.progreso * 100))}%` }} />
              </div>
            </div>
          )}

          {puntaje && puntaje.historia.length > 1 && (
            <ResponsiveContainer width="100%" height={110}>
              <LineChart data={puntaje.historia} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#23272F" vertical={false} />
                <XAxis dataKey="fecha" tick={{ fill: '#6B7280', fontSize: 10 }} tickLine={false} axisLine={{ stroke: '#2A2E37' }} tickFormatter={(f: string) => f.slice(5)} minTickGap={30} />
                <YAxis tick={{ fill: '#6B7280', fontSize: 10 }} tickLine={false} axisLine={false} width={30} />
                <Tooltip contentStyle={{ background: '#16181D', border: '1px solid #2A2E37', borderRadius: 8, fontSize: 12, color: '#E8E9EC' }} formatter={(v: number) => [v.toFixed(1), 'Inversión']} />
                <Line type="monotone" dataKey="puntos" stroke="#5FD0C4" strokeWidth={1.5} dot={{ r: 2, fill: '#5FD0C4' }} />
              </LineChart>
            </ResponsiveContainer>
          )}

          {puntaje && (
            <div className="mt-3 border-t border-steel-800 pt-3">
              <div className="mb-3 flex items-end justify-between">
                <div>
                  <div className="text-xs uppercase tracking-[0.16em] text-ink-faint">Habilidad</div>
                  <div className={'font-mono text-2xl font-medium tnum ' + (puntaje.habilidad >= 0 ? 'text-up' : 'text-down')}>
                    {puntaje.habilidad >= 0 ? '+' : ''}{puntaje.habilidad.toFixed(1)}
                  </div>
                </div>
                {puntaje.stats.winRate != null && (
                  <div className="text-right">
                    <div className="text-[11px] text-ink-faint">aciertos</div>
                    <div className="font-mono text-sm text-ink tnum">{fmtPct(puntaje.stats.winRate)}</div>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <Dato etiqueta="Ventas ganadoras" valor={String(puntaje.stats.ventasGanadoras)} />
                <Dato etiqueta="Ventas perdedoras" valor={String(puntaje.stats.ventasPerdedoras)} />
                <Dato etiqueta="Días conectado" valor={String(puntaje.stats.diasConectado)} />
                <Dato etiqueta="Noticias leídas" valor={String(puntaje.stats.noticiasLeidas)} />
              </div>
            </div>
          )}

          {stats && (
            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-steel-800 pt-3 text-sm">
              <Dato etiqueta="Mejor rendimiento" valor={stats.mejorRendimiento != null ? fmtPct(stats.mejorRendimiento) : '—'} />
              <Dato etiqueta="Torneos" valor={String(stats.torneos)} />
              <Dato etiqueta="Juega desde" valor={stats.juegaDesde ?? '—'} />
              <Dato etiqueta="Miembro desde" valor={stats.miembroDesde ? stats.miembroDesde.slice(0, 10) : '—'} />
            </div>
          )}
        </div>
      )}

      {/* perfil */}
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-xs font-medium uppercase tracking-[0.16em] text-ink-faint">Perfil</h2>
        {!editando && (
          <button onClick={() => setEditando(true)}
            className="flex items-center gap-1 text-xs text-ink-muted hover:text-accent" title="Editar perfil">
            <Pencil size={13} /> Editar
          </button>
        )}
      </div>
      <div className="mb-6 rounded-2xl border border-steel-800 bg-graphite-900 p-5">
        {!editando ? (
          <div className="space-y-3">
            <FilaPlana label="Nombre" valor={usuario.nombre} />
            <FilaPlana label="Apellido" valor={usuario.apellido} />
            <FilaPlana label="Apodo" valor={usuario.apodo} />
            <FilaPlana label="País" valor={usuario.pais} />
            <FilaPlana label="Fecha de nacimiento" valor={usuario.fechaNacimiento ? `${fmtFechaNac(usuario.fechaNacimiento)}${usuario.edad != null ? ` · ${usuario.edad} años` : ''}` : null} fijo />
            <FilaPlana label="Rol" valor={usuario.rol} />
            <FilaPlana label="Conocimiento" valor={usuario.conocimiento} />
            <FilaPlana label="Correo" valor={usuario.email} fijo />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-3">
              <Campo label="Nombre" className="flex-1">
                <input value={nombre} onChange={(e) => setNombre(e.target.value)} className={inputCls} />
              </Campo>
              <Campo label="Apellido" className="flex-1">
                <input value={apellido} onChange={(e) => setApellido(e.target.value)} className={inputCls} />
              </Campo>
            </div>
            <Campo label="Apodo">
              <input value={apodo} onChange={(e) => setApodo(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))} className={inputCls} />
            </Campo>
            <Campo label="País">
              <select value={pais} onChange={(e) => setPais(e.target.value)} className={inputCls}>
                {PAISES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </Campo>
            <Campo label="Rol">
              <select value={rol} onChange={(e) => setRol(e.target.value)} className={inputCls}>
                <option value="">—</option>
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </Campo>
            <Campo label="Conocimiento">
              <select value={conocimiento} onChange={(e) => setConocimiento(e.target.value)} className={inputCls}>
                <option value="">—</option>
                {CONOCIMIENTOS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Campo>
            <p className="text-[11px] text-ink-faint">La fecha de nacimiento y el correo no se editan aquí. El correo se cambia en Cuenta.</p>
            <div className="flex gap-2 pt-1">
              <button onClick={async () => { await guardarPerfil(); setEditando(false); }} disabled={guardando}
                className="flex-1 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-graphite-950 hover:opacity-90 disabled:opacity-40">
                {guardando ? '…' : guardado ? 'Guardado ✓' : 'Guardar'}
              </button>
              <button onClick={() => {
                setNombre(usuario.nombre ?? ''); setApellido(usuario.apellido ?? ''); setApodo(usuario.apodo ?? '');
                setPais(usuario.pais ?? 'Chile'); setRol(usuario.rol ?? ''); setConocimiento(usuario.conocimiento ?? '');
                setEditando(false); setGuardado(false);
              }}
                className="rounded-lg border border-steel-800 px-4 py-2.5 text-sm text-ink-muted hover:text-ink">
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* insignias */}
      <div className="mb-6 rounded-2xl border border-steel-800 bg-graphite-900 p-5">
        <Galeria />
      </div>

      {/* cuenta */}
      <h2 className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-ink-faint">Cuenta</h2>
      <div className="mb-6 rounded-2xl border border-steel-800 bg-graphite-900 p-2">
        <FilaCuenta label="Cambiar contraseña" abierto={seccion === 'clave'} onClick={() => setSeccion(seccion === 'clave' ? 'ninguna' : 'clave')}>
          <CambiarClave />
        </FilaCuenta>
      </div>

      {/* aporte voluntario */}
      <div className="mb-4 rounded-2xl border border-steel-800 bg-graphite-900 p-5 text-center">
        <Heart size={20} className="mx-auto mb-2 text-accent" />
        <p className="text-sm font-medium text-ink">Apoya a ZKB</p>
        <p className="mt-1 text-xs text-ink-muted">Es gratis y sin publicidad. Si te sirve, puedes ayudarme a pagar el servidor.</p>
        <a href="https://paypal.me/Zakiumy" target="_blank" rel="noopener noreferrer"
          className="mt-3 inline-block rounded-lg border border-accent/40 bg-accent/10 px-5 py-2 text-sm font-medium text-accent hover:bg-accent/20">
          Aportar con PayPal
        </a>
      </div>

      <button onClick={() => { setToken(null); onSalir(); }}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-steel-800 py-2.5 text-sm text-ink-muted hover:border-down hover:text-down">
        <LogOut size={15} /> Cerrar sesión
      </button>

      {pickerIcono && (
        <ModalIconos actual={icono} onClose={() => setPickerIcono(false)}
          onElegir={(id) => { setIcono(id); guardarPerfil(id); }} />
      )}
    </div>
  );
}

const inputCls = 'w-full rounded-lg border border-steel-800 bg-graphite-950 px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none';
const PAISES = ['Chile', 'Argentina', 'Perú', 'Colombia', 'México', 'España', 'Estados Unidos', 'Otro'];
const ROLES = ['Estudiante', 'Profesional/Empresario', 'Inversionista', 'Curioso/Otro'];
const CONOCIMIENTOS = ['Nunca he invertido', 'Lo básico', 'Ocasionalmente', 'Activamente'];

function Campo({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={'block ' + className}><span className="mb-1 block text-xs text-ink-faint">{label}</span>{children}</label>;
}
function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return <div><div className="text-xs text-ink-faint">{etiqueta}</div><div className="font-mono text-ink tnum">{valor}</div></div>;
}
function FilaPlana({ label, valor, fijo = false }: { label: string; valor: string | null; fijo?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-ink-faint">{label}{fijo && <span className="ml-1 text-[9px] uppercase tracking-wide text-ink-faint/60">fijo</span>}</span>
      <span className={'truncate text-right text-sm ' + (valor ? 'text-ink' : 'text-ink-faint')}>{valor || '—'}</span>
    </div>
  );
}
function FilaCuenta({ label, abierto, onClick, children }: { label: string; abierto: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <div>
      <button onClick={onClick} className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm text-ink hover:text-accent">
        {label}<span className="text-ink-faint">{abierto ? '−' : '+'}</span>
      </button>
      {abierto && <div className="px-3 pb-3">{children}</div>}
    </div>
  );
}


function CambiarClave() {
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const enviar = async () => {
    setMsg(null);
    try { await api.actualizarPassword(actual, nueva); setActual(''); setNueva(''); setMsg('Contraseña actualizada ✓'); }
    catch { setMsg('No se pudo. ¿La actual es correcta? (nueva mín. 6)'); }
  };
  return (
    <div className="space-y-2">
      <input value={actual} onChange={(e) => setActual(e.target.value)} type="password" placeholder="Contraseña actual" className={inputCls} />
      <input value={nueva} onChange={(e) => setNueva(e.target.value)} type="password" placeholder="Nueva contraseña" className={inputCls} />
      {msg && <p className="text-xs text-ink-muted">{msg}</p>}
      <button onClick={enviar} className="w-full rounded-lg bg-accent px-4 py-2 text-sm font-medium text-graphite-950 hover:opacity-90">Actualizar contraseña</button>
    </div>
  );
}
