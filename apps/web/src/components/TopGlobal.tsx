import { useEffect, useState } from 'react';
import { Globe } from 'lucide-react';
import { api } from '../api';
import type { Ranking } from '../types';
import { iconoSrc } from '../iconos';

// Top 10 del ranking global de INVERSOR + tu posición. Reutilizable en resultados.
export function TopGlobal() {
  const [r, setR] = useState<Ranking | null>(null);
  useEffect(() => { api.ranking('nivel').then(setR).catch(() => setR(null)); }, []);

  if (!r || r.top.length === 0) return null;
  const top = r.top.slice(0, 10);
  const yoEnTop = r.yo && top.some((e) => e.usuarioId === r.yo!.usuarioId);

  return (
    <section>
      <h3 className="mb-2 flex items-center gap-1.5 font-display text-sm font-semibold text-ink"><Globe size={15} className="text-accent" /> Top global · Inversor</h3>
      <div className="overflow-hidden rounded-2xl border border-steel-800">
        {top.map((e, i) => {
          const medalla = e.posicion === 1 ? '🥇' : e.posicion === 2 ? '🥈' : e.posicion === 3 ? '🥉' : null;
          const soyYo = r.yo && e.usuarioId === r.yo.usuarioId;
          return (
            <div key={e.usuarioId} className={'flex items-center gap-3 px-4 py-2.5 text-sm ' + (i > 0 ? 'border-t border-steel-800 ' : '') + (soyYo ? 'bg-accent/10' : 'bg-graphite-900')}>
              <span className="w-6 text-center font-mono text-ink-muted tnum">{medalla ?? e.posicion}</span>
              <img src={iconoSrc(e.icono)} alt="" className="h-6 w-6 shrink-0 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
              <span className={'flex-1 truncate ' + (soyYo ? 'text-accent' : 'text-ink')}>{e.apodo}{soyYo ? ' · tú' : ''}</span>
              <span className="font-mono text-ink tnum">Nv {e.nivel}</span>
            </div>
          );
        })}
        {/* tu fila, si no estás en el top 10 */}
        {r.yo && !yoEnTop && (
          <div className="flex items-center gap-3 border-t-2 border-accent/30 bg-accent/10 px-4 py-2.5 text-sm">
            <span className="w-6 text-center font-mono text-accent tnum">{r.yo.posicion}</span>
            <img src={iconoSrc(r.yo.icono)} alt="" className="h-6 w-6 shrink-0 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
            <span className="flex-1 truncate text-accent">{r.yo.apodo} · tú</span>
            <span className="font-mono text-accent tnum">Nv {r.yo.nivel}</span>
          </div>
        )}
      </div>
      {r.yo && (
        <p className="mt-1.5 text-center text-[11px] text-ink-faint">
          Estás #{r.yo.posicion} de {r.total} · top {Math.max(1, Math.ceil(r.yo.percentil * 100))}%
        </p>
      )}
    </section>
  );
}
