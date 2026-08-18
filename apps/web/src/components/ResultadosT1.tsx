import { useEffect, useState } from 'react';
import { Trophy, Crown } from 'lucide-react';
import { api } from '../api';
import type { ResultadosT1 } from '../types';
import { iconoSrc } from '../iconos';
import { TopGlobal } from './TopGlobal';

const fmtCLP = (n: number) => '$' + Math.round(n).toLocaleString('es-CL');
const fmtPct = (v: number) => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
const fmtFecha = (f: string) => { const [y, m, d] = f.split('-'); return `${d}-${m}-${y}`; };

export function ResultadosT1({ clave }: { clave: string }) {
  const [r, setR] = useState<ResultadosT1 | null>(null);
  useEffect(() => { api.resultadosT1(clave).then(setR).catch(() => setR(null)); }, [clave]);

  if (!r) return <p className="py-10 text-center text-sm text-ink-faint">Cargando resultados…</p>;
  if (!r.listo) {
    return (
      <div className="grid min-h-[30vh] place-items-center text-center">
        <div className="max-w-xs">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl border border-steel-800 text-ink-muted"><Trophy size={22} /></div>
          <p className="text-sm text-ink-muted">Los resultados se publican el {r.disponibleEl ? fmtFecha(r.disponibleEl) : 'día siguiente al cierre'}.</p>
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
            <span className="font-mono text-3xl font-semibold text-ink tnum">{fmtCLP(r.yo.capital)}</span>
            <span className={'font-mono text-sm tnum ' + (r.yo.gain >= 0 ? 'text-up' : 'text-down')}>{fmtPct(r.yo.gain)}</span>
          </div>
          <div className="mt-1 text-xs text-ink-faint">Desde {fmtCLP(r.yo.aportado)} inicial · efectivo {fmtCLP(r.yo.efectivo)}</div>
        </div>
      )}

      {/* podio */}
      {r.top && r.top.length > 0 && (
        <section>
          <h3 className="mb-2 flex items-center gap-1.5 font-display text-sm font-semibold text-accent"><Crown size={15} /> Ranking por capital final</h3>
          <div className="overflow-hidden rounded-2xl border border-steel-800">
            {r.top.map((e, i) => {
              const medalla = e.posicion === 1 ? '🥇' : e.posicion === 2 ? '🥈' : e.posicion === 3 ? '🥉' : null;
              return (
                <div key={i} className={'flex items-center gap-3 px-4 py-3 text-sm ' + (i > 0 ? 'border-t border-steel-800 ' : '') + 'bg-graphite-900'}>
                  <span className="w-7 text-center font-mono text-ink-muted tnum">{medalla ?? e.posicion}</span>
                  <img src={iconoSrc(e.icono)} alt="" className="h-6 w-6 shrink-0 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                  <span className="flex-1 truncate text-ink">{e.apodo}</span>
                  <div className="text-right">
                    <div className="font-mono text-ink tnum">{fmtCLP(e.capital)}</div>
                    <div className={'font-mono text-xs tnum ' + (e.gain >= 0 ? 'text-up' : 'text-down')}>{fmtPct(e.gain)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* resumen de inversiones */}
      {r.yo && r.yo.detalle.length > 0 && (
        <section>
          <h3 className="mb-2 font-display text-sm font-semibold text-ink">Tus inversiones al cierre</h3>
          <div className="space-y-1.5">
            {r.yo.detalle.map((d, i) => (
              <div key={i} className="flex items-center gap-2 rounded-lg border border-steel-800 bg-graphite-900 px-3 py-2 text-sm">
                <span className="flex-1 truncate text-ink">{d.nombre}</span>
                <span className="text-xs text-ink-faint tnum">{d.cantidad} acc.</span>
                <span className="font-mono text-ink tnum">{fmtCLP(d.valor)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <TopGlobal />
    </div>
  );
}
