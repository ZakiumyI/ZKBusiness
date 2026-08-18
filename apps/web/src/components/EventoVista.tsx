import { CalendarClock, Trophy, Lock, Sparkles } from 'lucide-react';
import type { EventoResumen } from '../types';

const ESTADO_LABEL: Record<EventoResumen['estado'], string> = {
  proximo: 'Próximamente',
  en_curso: 'En curso',
  cerrado: 'Esperando resultados',
  finalizado: 'Finalizado',
  archivado: 'Archivado',
};

const fmtFecha = (f: string) => {
  const [y, m, d] = f.split('-');
  return `${d}-${m}-${y}`;
};

export function EventoVista({ evento, onUnirse, uniendo }: { evento: EventoResumen; onUnirse?: () => void; uniendo?: boolean }) {
  const e = evento;
  const cfg = e.config as { monto_inicial?: number; aporte_semanal?: number; empresa_rut?: number };
  const refLabel = e.estado === 'proximo' ? 'Comienza en' : e.estado === 'en_curso' ? 'Cierra en' : e.estado === 'cerrado' ? 'Resultados en' : 'Terminó';

  return (
    <div>
      <div className="mb-4 flex items-center gap-2">
        <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-accent">{e.tipoNombre}</span>
        <span className={'rounded-full px-2 py-0.5 text-[11px] ' + (e.estado === 'en_curso' ? 'bg-up/15 text-up' : e.estado === 'finalizado' ? 'bg-steel-800 text-ink-faint' : 'bg-steel-800 text-ink-muted')}>
          {ESTADO_LABEL[e.estado]}
        </span>
      </div>

      <h2 className="mb-1 font-display text-xl font-semibold text-ink">{e.nombre}</h2>
      {e.descripcion && <p className="mb-4 text-sm text-ink-muted">{e.descripcion}</p>}

      {/* cuenta regresiva */}
      {e.estado !== 'finalizado' && (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-accent/25 bg-gradient-to-b from-accent/10 to-graphite-900 p-4">
          <CalendarClock size={22} className="text-accent" />
          <div>
            <div className="text-xs text-ink-faint">{refLabel}</div>
            <div className="font-mono text-2xl font-semibold text-ink tnum">{e.diasRestantes} día{e.diasRestantes === 1 ? '' : 's'}</div>
          </div>
        </div>
      )}

      {/* historia / contexto */}
      {e.historia && (
        <div className="mb-4 rounded-2xl border border-steel-800 bg-graphite-900 p-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs uppercase tracking-wide text-ink-faint"><Sparkles size={13} /> Contexto</div>
          <p className="text-sm leading-relaxed text-ink-muted">{e.historia}</p>
        </div>
      )}

      {/* parámetros clave (tipo 1) */}
      {e.tipo === 1 && (cfg.monto_inicial || cfg.aporte_semanal) && (
        <div className="mb-4 grid grid-cols-2 gap-3">
          {cfg.monto_inicial != null && (
            <div className="rounded-xl border border-steel-800 bg-graphite-900 p-3">
              <div className="text-[11px] text-ink-faint">Capital inicial</div>
              <div className="font-mono text-lg text-ink tnum">${cfg.monto_inicial.toLocaleString('es-CL')}</div>
            </div>
          )}
          {cfg.aporte_semanal != null && cfg.aporte_semanal > 0 && (
            <div className="rounded-xl border border-steel-800 bg-graphite-900 p-3">
              <div className="text-[11px] text-ink-faint">Auspicio semanal</div>
              <div className="font-mono text-lg text-ink tnum">${cfg.aporte_semanal.toLocaleString('es-CL')}</div>
            </div>
          )}
        </div>
      )}

      {/* fechas */}
      <div className="mb-5 space-y-1.5 rounded-2xl border border-steel-800 bg-graphite-900 p-4 text-sm">
        <div className="flex justify-between"><span className="text-ink-faint">Inicio</span><span className="tnum text-ink">{fmtFecha(e.inicio)}</span></div>
        <div className="flex justify-between"><span className="text-ink-faint">Cierre de participación</span><span className="tnum text-ink">{fmtFecha(e.cierre)}</span></div>
        <div className="flex justify-between"><span className="text-ink-faint">Resultados</span><span className="tnum text-ink">{fmtFecha(e.resultados)}</span></div>
      </div>

      {/* acción */}
      {onUnirse && e.estado === 'en_curso' ? (
        <button onClick={onUnirse} disabled={uniendo}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 text-sm font-medium text-graphite-950 hover:opacity-90 disabled:opacity-60">
          {uniendo ? 'Uniéndote…' : 'Unirme al evento'}
        </button>
      ) : (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-steel-700 py-4 text-sm text-ink-faint">
          {e.estado === 'finalizado'
            ? <><Trophy size={15} /> Resultados próximamente</>
            : e.estado === 'cerrado'
            ? <><Lock size={15} /> Participación cerrada · esperando resultados</>
            : <><Lock size={15} /> La participación se habilitará pronto</>}
        </div>
      )}
    </div>
  );
}
