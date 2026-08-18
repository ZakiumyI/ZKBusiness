import { useEffect, useState } from 'react';
import { Trophy, Target, Award, Check, ListChecks, Medal, Coins, History as HistoryIcon } from 'lucide-react';
import { api } from '../api';
import type { Ranking, Mision } from '../types';
import { iconoSrc } from '../iconos';
import { ModalDesbloqueo } from './ModalDesbloqueo';

export function Retos() {
  const [vista, setVista] = useState<'misiones' | 'ranking' | 'impulsos'>('misiones');
  return (
    <div>
      <h1 className="mb-1 font-display text-2xl font-semibold tracking-tight">Retos</h1>
      <p className="mb-4 text-sm text-ink-muted">Misiones para subir de nivel y ranking global</p>

      <div className="mb-5 flex gap-1 rounded-lg border border-steel-800 bg-graphite-900 p-1">
        <Tab activo={vista === 'misiones'} onClick={() => setVista('misiones')} icon={<ListChecks size={14} />}>Misiones</Tab>
        <Tab activo={vista === 'ranking'} onClick={() => setVista('ranking')} icon={<Medal size={14} />}>Ranking</Tab>
        <Tab activo={vista === 'impulsos'} onClick={() => setVista('impulsos')} icon={<Coins size={14} />}>Impulsos</Tab>
      </div>

      {vista === 'misiones' ? <MisionesVista /> : vista === 'ranking' ? <RankingVista /> : <ImpulsosVista />}
    </div>
  );
}

// ---------- Misiones ----------
const compacto = (n: number) =>
  n >= 1e6 ? (n / 1e6).toFixed(n % 1e6 ? 1 : 0) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(0) + 'k' : String(Math.round(n));

const diasRestantes = (fin: string | null) => {
  if (!fin) return null;
  return Math.max(0, Math.ceil((new Date(fin + 'T23:59:59').getTime() - Date.now()) / 86400000));
};

function MisionesVista() {
  const [misiones, setMisiones] = useState<Mision[] | null>(null);
  const [canjeando, setCanjeando] = useState<string | null>(null);
  const [desbloqueo, setDesbloqueo] = useState<string | null>(null);

  const recargar = () => api.misiones().then(setMisiones).catch(() => setMisiones([]));
  useEffect(() => { recargar(); }, []);

  const canjear = async (m: Mision) => {
    if (!m.cumplida || m.canjeada || canjeando) return;
    setCanjeando(m.clave);
    try {
      const res = await api.canjearMision(m.clave) as unknown as { recompensa?: { icono?: string | null } };
      // primera vez: al reclamar el nivel 1 de una familia que otorga un ícono
      // solo las permanentes (tipo 'fija') otorgan íconos hoy; temporada/semanales no
      if (m.tipo === 'fija' && m.nivel === 1 && res?.recompensa?.icono) setDesbloqueo(res.recompensa.icono);
      await recargar();
    }
    catch { /* noop */ }
    finally { setCanjeando(null); }
  };

  if (!misiones) return <p className="py-10 text-center text-sm text-ink-faint">Cargando misiones…</p>;

  const temporales = misiones.filter((m) => m.tipo === 'temporal');
  const semanales = misiones.filter((m) => m.tipo === 'semanal');
  const fijas = misiones.filter((m) => m.tipo === 'fija');

  return (
    <div className="space-y-6">
      {temporales.length > 0 && (
        <section>
          <h2 className="mb-2 font-display text-sm font-semibold uppercase tracking-wide text-accent">De temporada</h2>
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
            {temporales.map((m) => (
              <div key={m.clave} className="w-[82%] shrink-0 snap-start sm:w-[60%]">
                <TarjetaTemporada m={m} onCanjear={() => canjear(m)} canjeando={canjeando === m.clave} />
              </div>
            ))}
          </div>
        </section>
      )}

      {semanales.length > 0 && (
        <SeccionScroll titulo="Semanales" nota="Se reinician el lunes" items={semanales} onCanjear={canjear} canjeando={canjeando} />
      )}

      {fijas.length > 0 && <SeccionFijas items={fijas} onCanjear={canjear} canjeando={canjeando} />}

      {desbloqueo && <ModalDesbloqueo icono={desbloqueo} onClose={() => setDesbloqueo(null)} />}
    </div>
  );
}

// tarjeta destacada para temporada (scroll horizontal)
function TarjetaTemporada({ m, onCanjear, canjeando }: { m: Mision; onCanjear: () => void; canjeando: boolean }) {
  const dias = diasRestantes(m.fin);
  const pct = m.objetivo > 0 ? Math.min(100, (m.progreso / m.objetivo) * 100) : 0;
  const reclamable = m.cumplida && !m.canjeada;
  return (
    <button
      onClick={onCanjear}
      disabled={!reclamable || canjeando}
      className={'h-full w-full rounded-2xl border p-4 text-left transition-all ' +
        (m.canjeada ? 'border-steel-800 bg-graphite-900 opacity-70'
          : reclamable ? 'border-accent bg-accent/15 hover:bg-accent/20 active:scale-[0.99] cursor-pointer'
          : 'border-accent/25 bg-gradient-to-b from-accent/10 to-graphite-900')}>
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className={'font-display text-base font-semibold ' + (m.canjeada ? 'text-ink-muted line-through' : 'text-ink')}>{m.titulo}</p>
            {m.totalNiveles > 1 && (
              <span className="shrink-0 rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-medium text-accent">Nv {m.nivel}/{m.totalNiveles}</span>
            )}
          </div>
          {m.descripcion && <p className="text-xs leading-relaxed text-ink-muted">{m.descripcion}</p>}
        </div>
        <span className="shrink-0 rounded-full bg-accent/15 px-2 py-1 text-xs font-medium text-accent">+{m.recompensa.exp} EXP{m.recompensa.impulsos > 0 ? ` · +${m.recompensa.impulsos}` : ''}</span>
      </div>
      {m.canjeada ? (
        <p className="flex items-center gap-1 text-xs text-ink-faint"><Check size={13} /> Reclamada</p>
      ) : reclamable ? (
        <p className="text-center text-sm font-medium text-accent">{canjeando ? 'Canjeando…' : '¡Toca para reclamar!'}</p>
      ) : (
        <>
          <div className="mb-1 flex justify-between text-[11px] text-ink-faint tnum">
            <span>{dias !== null ? `Termina en ${dias} día${dias === 1 ? '' : 's'}` : ''}</span>
            <span>{compacto(m.progreso)} / {compacto(m.objetivo)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-graphite-950">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${Math.max(2, pct)}%` }} />
          </div>
        </>
      )}
    </button>
  );
}

// sección con lista scrolleable de altura limitada
function SeccionScroll({ titulo, nota, items, onCanjear, canjeando }: { titulo: string; nota?: string; items: Mision[]; onCanjear: (m: Mision) => void; canjeando: string | null }) {
  const hechas = items.filter((m) => m.canjeada).length;
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-ink-muted">{titulo}</h2>
        <span className="text-xs text-ink-faint">{nota ? nota + ' · ' : ''}{hechas}/{items.length}</span>
      </div>
      <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
        {items.map((m) => <TarjetaMision key={m.clave} m={m} onCanjear={() => onCanjear(m)} canjeando={canjeando === m.clave} />)}
      </div>
    </section>
  );
}

// sección de logros fijos con pestañas por categoría
function SeccionFijas({ items, onCanjear, canjeando }: { items: Mision[]; onCanjear: (m: Mision) => void; canjeando: string | null }) {
  const cats = Array.from(new Set(items.map((m) => m.categoria || 'Otros')));
  const [cat, setCat] = useState(cats[0]);
  const visibles = items.filter((m) => (m.categoria || 'Otros') === cat);
  const hechas = visibles.filter((m) => m.canjeada).length;
  return (
    <section>
      <h2 className="mb-2 font-display text-sm font-semibold uppercase tracking-wide text-ink-muted">Logros</h2>
      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
        {cats.map((c) => (
          <button key={c} onClick={() => setCat(c)}
            className={'shrink-0 rounded-full px-3 py-1 text-xs transition-colors ' + (c === cat ? 'bg-accent/15 text-accent' : 'border border-steel-800 text-ink-faint hover:text-ink')}>
            {c}
          </button>
        ))}
      </div>
      <div className="mb-1 flex justify-end text-[11px] text-ink-faint">{hechas}/{visibles.length} completadas</div>
      <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
        {visibles.map((m) => <TarjetaMision key={m.clave} m={m} onCanjear={() => onCanjear(m)} canjeando={canjeando === m.clave} />)}
      </div>
    </section>
  );
}

function TarjetaMision({ m, onCanjear, canjeando }: { m: Mision; onCanjear: () => void; canjeando: boolean }) {
  const pct = m.objetivo > 0 ? Math.min(100, (m.progreso / m.objetivo) * 100) : 0;
  const reclamable = m.cumplida && !m.canjeada;
  return (
    <button
      onClick={onCanjear}
      disabled={!reclamable || canjeando}
      className={'block w-full rounded-xl border p-3 text-left transition-all ' +
        (m.canjeada ? 'border-steel-800 bg-graphite-900 opacity-70'
          : reclamable ? 'border-accent bg-accent/10 hover:bg-accent/15 active:scale-[0.99] cursor-pointer'
          : 'border-steel-800 bg-graphite-900')}>
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className={'text-sm font-medium ' + (m.canjeada ? 'text-ink-muted line-through' : 'text-ink')}>{m.titulo}</p>
            {m.totalNiveles > 1 && (
              <span className="shrink-0 rounded bg-steel-800 px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">Nv {m.nivel}/{m.totalNiveles}</span>
            )}
          </div>
          {m.descripcion && <p className="text-xs leading-relaxed text-ink-faint">{m.descripcion}</p>}
        </div>
        {m.canjeada
          ? <span className="flex shrink-0 items-center gap-1 rounded-full bg-steel-800 px-2 py-1 text-xs text-ink-faint"><Check size={12} /> +{m.recompensa.exp}</span>
          : <span className={'shrink-0 rounded-full px-2 py-1 text-xs ' + (reclamable ? 'bg-accent/15 text-accent' : 'border border-steel-700 text-ink-muted')}>+{m.recompensa.exp} EXP{m.recompensa.impulsos > 0 ? ` · +${m.recompensa.impulsos}` : ''}</span>}
      </div>
      {reclamable ? (
        <p className="text-center text-sm font-medium text-accent">{canjeando ? 'Canjeando…' : '¡Toca para reclamar!'}</p>
      ) : !m.canjeada ? (
        <div>
          <div className="mb-1 flex justify-end text-[11px] text-ink-faint tnum">{compacto(m.progreso)} / {compacto(m.objetivo)}</div>
          <div className="h-1.5 overflow-hidden rounded-full bg-graphite-950">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${Math.max(2, pct)}%` }} />
          </div>
        </div>
      ) : null}
    </button>
  );
}

// ---------- Ranking ----------
function RankingVista() {
  const [por, setPor] = useState<'nivel' | 'habilidad'>('nivel');
  const [data, setData] = useState<Ranking | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    setCargando(true);
    api.ranking(por).then(setData).catch(() => setData(null)).finally(() => setCargando(false));
  }, [por]);

  const medalla = (pos: number) => (pos === 1 ? '🥇' : pos === 2 ? '🥈' : pos === 3 ? '🥉' : null);
  const topPct = (percentil: number) => `Top ${Math.max(1, Math.ceil(percentil * 100))}%`;
  const signo = (v: number) => (v >= 0 ? '+' : '') + v.toFixed(1);

  const metrica = (e: { nivel: number; exp: number; habilidad: number }, grande = false) => {
    if (por === 'nivel') {
      return grande
        ? <span className="font-mono text-sm text-accent tnum">Nivel {e.nivel}</span>
        : <span className="font-mono text-xs text-ink-muted tnum"><span className="text-accent">Nv {e.nivel}</span> · {e.exp.toFixed(0)} EXP</span>;
    }
    return <span className={`font-mono ${grande ? 'text-sm' : 'text-xs'} tnum ${e.habilidad >= 0 ? 'text-up' : 'text-down'}`}>{signo(e.habilidad)}</span>;
  };

  return (
    <div>
      <div className="mb-4 flex gap-1 rounded-lg border border-steel-800 bg-graphite-900 p-1">
        <Tab activo={por === 'nivel'} onClick={() => setPor('nivel')} icon={<Award size={14} />}>Nivel</Tab>
        <Tab activo={por === 'habilidad'} onClick={() => setPor('habilidad')} icon={<Target size={14} />}>Habilidad</Tab>
      </div>
      <p className="mb-4 text-[11px] leading-relaxed text-ink-faint">
        {por === 'nivel'
          ? 'INVERSOR mide tu experiencia: sube con constancia, misiones y ganancias. Nunca baja.'
          : 'HABILIDAD mide tu acierto: suma tus ventas ganadoras y resta las perdedoras. Puede ser negativa.'}
      </p>

      {cargando ? (
        <p className="py-10 text-center text-sm text-ink-faint">Cargando ranking…</p>
      ) : !data || data.total === 0 ? (
        <div className="grid min-h-[30vh] place-items-center text-center">
          <div className="max-w-xs">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-steel-800 text-ink-muted"><Trophy size={22} /></div>
            <p className="text-sm text-ink-muted">Aún no hay inversionistas en el ranking. Juega en el Simulador y lee noticias para aparecer.</p>
          </div>
        </div>
      ) : (
        <>
          {data.yo && (
            <div className="mb-5 rounded-2xl border border-accent/40 bg-accent/5 p-4">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-xs uppercase tracking-wide text-accent">Tu posición</span>
                <span className="text-xs text-ink-muted">{topPct(data.yo.percentil)} · de {data.total}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-2xl font-semibold text-ink tnum">#{data.yo.posicion}</span>
                <img src={iconoSrc(data.yo.icono)} alt="" className="h-7 w-7 shrink-0 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                <span className="flex-1 truncate font-medium text-ink">{data.yo.apodo}</span>
                {metrica(data.yo, true)}
              </div>
            </div>
          )}
          <div className="overflow-hidden rounded-2xl border border-steel-800">
            {data.top.map((e, i) => {
              const esYo = data.yo?.posicion === e.posicion;
              return (
                <div key={e.usuarioId}
                  className={'flex items-center gap-3 px-4 py-3 text-sm ' + (i > 0 ? 'border-t border-steel-800 ' : '') + (esYo ? 'bg-accent/5' : 'bg-graphite-900')}>
                  <span className="w-7 text-center font-mono text-ink-muted tnum">{medalla(e.posicion) ?? e.posicion}</span>
                  <img src={iconoSrc(e.icono)} alt="" className="h-7 w-7 shrink-0 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                  <span className="flex-1 truncate text-ink">{e.apodo}</span>
                  {metrica(e)}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function Tab({ activo, onClick, icon, children }: { activo: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button onClick={onClick}
      className={'flex flex-1 items-center justify-center gap-1.5 rounded-md py-2 text-sm transition-colors ' + (activo ? 'bg-accent/15 text-accent' : 'text-ink-faint hover:text-ink')}>
      {icon} {children}
    </button>
  );
}

function ImpulsosVista() {
  const [r, setR] = useState<import('../types').ImpulsoRanking | null>(null);
  useEffect(() => { api.impulsoRanking().then(setR).catch(() => setR(null)); }, []);

  if (!r) return <p className="py-10 text-center text-sm text-ink-faint">Cargando…</p>;

  return (
    <div className="space-y-5">
      {/* resumen personal: tu récord y tu actual */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-steel-800 bg-graphite-900 p-4 text-center">
          <div className="text-[11px] uppercase tracking-wide text-ink-faint">Tu récord</div>
          <div className="font-mono text-2xl font-semibold text-ink tnum">{(r.historico.yo?.valor ?? 0).toLocaleString('es-CL')}</div>
        </div>
        <div className="rounded-2xl border border-accent/30 bg-accent/5 p-4 text-center">
          <div className="text-[11px] uppercase tracking-wide text-accent">Tu actual</div>
          <div className="font-mono text-2xl font-semibold text-ink tnum">{(r.actual.yo?.valor ?? 0).toLocaleString('es-CL')}</div>
        </div>
      </div>


      <ListaImpulsos titulo="Histórico" subtitulo="Los que más IMPULSOS han alcanzado" icon={<HistoryIcon size={15} />} lista={r.historico} mostrarYo={false} />
      <ListaImpulsos titulo="Actual" subtitulo="Los que más IMPULSOS tienen ahora" icon={<Coins size={15} />} lista={r.actual} mostrarYo={true} />
    </div>
  );
}

function ListaImpulsos({ titulo, subtitulo, icon, lista, mostrarYo }: {
  titulo: string; subtitulo: string; icon: React.ReactNode;
  lista: import('../types').ImpulsoRankLista; mostrarYo: boolean;
}) {
  const yoEnTop = lista.yo && lista.top.some((e) => e.posicion === lista.yo!.posicion);
  return (
    <section>
      <h3 className="mb-0.5 flex items-center gap-1.5 font-display text-sm font-semibold text-accent">{icon} {titulo}</h3>
      <p className="mb-2 text-[11px] text-ink-faint">{subtitulo}</p>
      {lista.top.length === 0 ? (
        <p className="rounded-xl border border-dashed border-steel-700 py-4 text-center text-xs text-ink-faint">Aún no hay jugadores.</p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-steel-800">
          {lista.top.map((e) => {
            const medalla = e.posicion === 1 ? '🥇' : e.posicion === 2 ? '🥈' : e.posicion === 3 ? '🥉' : null;
            const soyYo = lista.yo && e.posicion === lista.yo.posicion && e.valor === lista.yo.valor;
            return (
              <div key={e.posicion} className={'flex items-center gap-3 px-4 py-2.5 text-sm ' + (e.posicion > 1 ? 'border-t border-steel-800 ' : '') + (soyYo ? 'bg-accent/10' : 'bg-graphite-900')}>
                <span className="w-6 text-center font-mono text-ink-muted tnum">{medalla ?? e.posicion}</span>
                <img src={iconoSrc(e.icono)} alt="" className="h-7 w-7 shrink-0 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                <span className={'flex-1 truncate ' + (soyYo ? 'text-accent' : 'text-ink')}>{e.apodo}</span>
                <span className="font-mono text-ink tnum">{e.valor.toLocaleString('es-CL')}</span>
              </div>
            );
          })}
          {mostrarYo && lista.yo && !yoEnTop && (
            <div className="flex items-center gap-3 border-t-2 border-accent/30 bg-accent/10 px-4 py-2.5 text-sm">
              <span className="w-6 text-center font-mono text-accent tnum">{lista.yo.posicion}</span>
              <span className="flex-1 text-accent">Tú</span>
              <span className="font-mono text-accent tnum">{lista.yo.valor.toLocaleString('es-CL')}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
