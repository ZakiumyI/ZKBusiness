import { useEffect, useState } from 'react';
import { Trophy, Crown, Star, Check, X } from 'lucide-react';
import { api } from '../api';
import type { ResultadosT2 } from '../types';
import { iconoSrc } from '../iconos';
import { TopGlobal } from './TopGlobal';

const fmtVar = (v: number) => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
const fmtFecha = (f: string) => { const [y, m, d] = f.split('-'); return `${d}-${m}-${y}`; };

export function ResultadosT2({ clave }: { clave: string }) {
  const [r, setR] = useState<ResultadosT2 | null>(null);
  useEffect(() => { api.resultadosT2(clave).then(setR).catch(() => setR(null)); }, [clave]);

  if (!r) return <p className="py-10 text-center text-sm text-ink-faint">Cargando resultados…</p>;
  if (!r.listo) {
    return (
      <div className="grid min-h-[30vh] place-items-center text-center">
        <div className="max-w-xs">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl border border-steel-800 text-ink-muted"><Trophy size={22} /></div>
          <p className="text-sm text-ink-muted">
            {r.motivo === 'faltan precios de la fecha objetivo'
              ? 'Aún no están los precios de la fecha objetivo. Los resultados llegan apenas se carguen.'
              : `Los resultados se publican el ${r.disponibleEl ? fmtFecha(r.disponibleEl) : 'día siguiente al cierre'}.`}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* tu resultado */}
      {r.yo && (
        <div className="rounded-2xl border border-accent/40 bg-accent/5 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs uppercase tracking-wide text-accent">Tu resultado</span>
            <span className="text-xs text-ink-muted">#{r.yo.posicion} de {r.total}</span>
          </div>
          <div className="mb-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold text-ink tnum">{r.yo.total}</span>
            <span className="text-sm text-ink-faint">pts</span>
            {r.yo.ordenPerfecto && <span className="ml-auto flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-xs text-accent"><Crown size={12} /> Orden perfecto</span>}
          </div>
          <div className="flex gap-2 text-center text-xs">
            <div className="flex-1 rounded-lg bg-graphite-950 py-2"><div className="text-ink-faint">Orden</div><div className="font-mono text-ink tnum">{r.yo.ptsOrden}</div></div>
            <div className="flex-1 rounded-lg bg-graphite-950 py-2"><div className="text-ink-faint">Magnitud</div><div className="font-mono text-ink tnum">{r.yo.ptsMag}</div></div>
            <div className="flex-1 rounded-lg bg-graphite-950 py-2"><div className="text-ink-faint">Bonus</div><div className="font-mono text-ink tnum">{r.yo.bonus}</div></div>
          </div>
        </div>
      )}

      {/* liga de expertos */}
      {r.ligaExpertos && r.ligaExpertos.length > 0 && (
        <section>
          <h3 className="mb-2 flex items-center gap-1.5 font-display text-sm font-semibold text-accent"><Crown size={15} /> Liga de expertos de la temporada</h3>
          <p className="mb-2 text-[11px] text-ink-faint">Acertaron el orden completo.</p>
          <div className="space-y-1.5">
            {r.ligaExpertos.map((e, i) => (
              <div key={i} className="flex items-center gap-2 rounded-lg border border-accent/25 bg-accent/5 px-3 py-2 text-sm">
                <img src={iconoSrc(e.icono)} alt="" className="h-6 w-6 shrink-0 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                <span className="flex-1 truncate text-ink">{e.apodo}</span>
                <span className="font-mono text-accent tnum">{e.total}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* expertos por empresa */}
      {r.expertosEmpresa && r.expertosEmpresa.length > 0 && (
        <section>
          <h3 className="mb-2 flex items-center gap-1.5 font-display text-sm font-semibold text-ink"><Star size={15} className="text-accent" /> Expertos en una empresa</h3>
          <p className="mb-2 text-[11px] text-ink-faint">Acertaron la variación de una empresa.</p>
          <div className="space-y-2">
            {r.expertosEmpresa.map((e, i) => (
              <div key={i} className="rounded-lg border border-steel-800 bg-graphite-900 px-3 py-2">
                <div className="text-sm text-ink">{e.nombre}</div>
                <div className="text-xs text-ink-muted">{e.jugadores.join(', ')}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ranking real */}
      {r.rankingReal && (
        <section>
          <h3 className="mb-0.5 font-display text-sm font-semibold text-ink">Variación real</h3>
          {r.fechaInicio && r.fechaObjetivo && (
            <p className="mb-2 text-[11px] text-ink-faint tnum">{fmtFecha(r.fechaInicio)} → {fmtFecha(r.fechaObjetivo)}</p>
          )}
          <div className="overflow-hidden rounded-xl border border-steel-800">
            {r.rankingReal.map((e, i) => (
              <div key={e.empresaId} className={'flex items-center gap-2 px-3 py-2 text-sm ' + (i > 0 ? 'border-t border-steel-800 ' : '') + 'bg-graphite-900'}>
                <span className="w-5 font-mono text-ink-faint tnum">{i + 1}</span>
                <span className="flex-1 text-ink">{e.nombre}</span>
                <span className={'font-mono tnum ' + (e.variacion >= 0 ? 'text-up' : 'text-down')}>{fmtVar(e.variacion)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* tu desglose por empresa */}
      {r.yo && (
        <section>
          <h3 className="mb-2 font-display text-sm font-semibold text-ink">Tu predicción vs. la realidad</h3>
          <div className="space-y-1.5">
            {r.yo.porEmpresa.map((e, i) => {
              const flecha = (d: string) => (d === 'sube' ? '▲' : d === 'baja' ? '▼' : '=');
              const real = e.variacionReal;
              return (
                <div key={i} className="rounded-lg border border-steel-800 bg-graphite-900 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="flex-1 truncate text-sm text-ink">{e.nombre}</span>
                    {e.dirOK ? <Check size={15} className="text-up" /> : <X size={15} className="text-down" />}
                    {e.experto && <Star size={14} className="text-accent" />}
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-xs">
                    <span className="text-ink-faint">Tú: <span className={'tnum ' + (e.tuDir === 'sube' ? 'text-up' : e.tuDir === 'baja' ? 'text-down' : 'text-ink-muted')}>{flecha(e.tuDir)} {e.tuDir !== 'mantiene' ? `${e.tuValor}${e.tuUnidad}` : '—'}</span></span>
                    <span className="text-ink-faint">Real: <span className={'tnum ' + (real != null && real > 0 ? 'text-up' : real != null && real < 0 ? 'text-down' : 'text-ink-muted')}>{real != null ? (real >= 0 ? '+' : '') + real + '%' : '—'}</span></span>
                    <span className="ml-auto text-ink-faint tnum">pos {e.posPred + 1}{e.posReal != null ? ` / ${e.posReal + 1}` : ''}</span>
                  </div>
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
