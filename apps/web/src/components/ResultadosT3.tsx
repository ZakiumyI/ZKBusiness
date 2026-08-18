import { useEffect, useState } from 'react';
import { Trophy, Crown, Check, X, TrendingUp, TrendingDown } from 'lucide-react';
import { api } from '../api';
import type { ResultadosT3 } from '../types';
import { iconoSrc } from '../iconos';
import { TopGlobal } from './TopGlobal';

const fmtFecha = (f: string) => { const [y, m, d] = f.split('-'); return `${d}-${m}-${y}`; };
const Flecha = ({ d }: { d: string | null }) =>
  d === 'sube' ? <TrendingUp size={13} className="text-up" /> : d === 'baja' ? <TrendingDown size={13} className="text-down" /> : <span className="text-ink-faint">—</span>;

export function ResultadosT3({ clave }: { clave: string }) {
  const [r, setR] = useState<ResultadosT3 | null>(null);
  useEffect(() => { api.resultadosT3(clave).then(setR).catch(() => setR(null)); }, [clave]);

  if (!r) return <p className="py-10 text-center text-sm text-ink-faint">Cargando resultados…</p>;
  if (!r.listo) {
    return (
      <div className="grid min-h-[30vh] place-items-center text-center">
        <div className="max-w-xs">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl border border-steel-800 text-ink-muted"><Trophy size={22} /></div>
          <p className="text-sm text-ink-muted">Los resultados se publican el {r.disponibleEl ? fmtFecha(r.disponibleEl) : 'día siguiente al cierre'}, cuando salgan los estados.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {r.yo && (
        <div className="rounded-2xl border border-accent/40 bg-accent/5 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs uppercase tracking-wide text-accent">Tu resultado</span>
            <span className="text-xs text-ink-muted">#{r.yo.posicion} de {r.total}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold text-ink tnum">{r.yo.puntaje}</span>
            <span className="text-sm text-ink-faint">pts</span>
            <span className="ml-auto text-sm text-ink-muted tnum">{r.yo.aciertos}/{r.yo.totalInd} aciertos</span>
          </div>
          {r.yo.perfecto && <div className="mt-2 flex items-center gap-1 text-xs text-accent"><Crown size={13} /> ¡Predicción perfecta!</div>}
        </div>
      )}

      {/* desglose por empresa */}
      {r.yo && r.yo.desglose.map((emp, i) => (
        <section key={i}>
          <h3 className="mb-2 font-display text-sm font-semibold text-ink">{emp.nombre}</h3>
          <div className="overflow-hidden rounded-xl border border-steel-800">
            {emp.indicadores.map((ind, j) => (
              <div key={j} className={'flex items-center gap-3 px-3 py-2 text-sm ' + (j > 0 ? 'border-t border-steel-800 ' : '') + 'bg-graphite-900'}>
                <span className="flex-1 text-ink">{ind.indicador}</span>
                <span className="flex items-center gap-1 text-xs text-ink-faint">tú <Flecha d={ind.tuDir} /></span>
                <span className="flex items-center gap-1 text-xs text-ink-faint">real <Flecha d={ind.dirReal} /></span>
                {ind.ok ? <Check size={15} className="text-up" /> : <X size={15} className="text-down" />}
              </div>
            ))}
          </div>
        </section>
      ))}

      {/* ranking del evento */}
      {r.top && r.top.length > 0 && (
        <section>
          <h3 className="mb-2 flex items-center gap-1.5 font-display text-sm font-semibold text-accent"><Crown size={15} /> Ranking del evento</h3>
          <div className="overflow-hidden rounded-2xl border border-steel-800">
            {r.top.map((e, i) => {
              const medalla = e.posicion === 1 ? '🥇' : e.posicion === 2 ? '🥈' : e.posicion === 3 ? '🥉' : null;
              return (
                <div key={i} className={'flex items-center gap-3 px-4 py-2.5 text-sm ' + (i > 0 ? 'border-t border-steel-800 ' : '') + 'bg-graphite-900'}>
                  <span className="w-6 text-center font-mono text-ink-muted tnum">{medalla ?? e.posicion}</span>
                  <img src={iconoSrc(e.icono)} alt="" className="h-6 w-6 shrink-0 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                  <span className="flex-1 truncate text-ink">{e.apodo}</span>
                  <span className="text-xs text-ink-faint tnum">{e.aciertos}/{e.totalInd}</span>
                  <span className="font-mono text-ink tnum">{e.puntaje}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <TopGlobal />
    </div>
  );
}
