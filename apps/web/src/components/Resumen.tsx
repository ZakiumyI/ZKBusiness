import { useEffect, useState } from 'react';
import { api } from '../api';
import type { ResumenItem } from '../types';
import { fmtPct } from '../format';

export function Resumen({ onSelect }: { onSelect: (id: string) => void }) {
  const [items, setItems] = useState<ResumenItem[]>([]);
  const [seguidas, setSeguidas] = useState<Set<string>>(new Set());
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    Promise.all([
      api.resumen(),
      api.seguidas().then((s) => new Set(s.empresas.map((e) => e.id))).catch(() => new Set<string>()),
    ])
      .then(([r, s]) => { setItems(r); setSeguidas(s); })
      .catch(() => setItems([]))
      .finally(() => setCargando(false));
  }, []);

  // primero las seguidas, luego el resto (ambos alfabéticos ya vienen del backend)
  const ordenadas = [...items].sort((a, b) => {
    const sa = seguidas.has(a.id) ? 0 : 1;
    const sb = seguidas.has(b.id) ? 0 : 1;
    return sa - sb;
  });

  if (cargando) return <p className="py-10 text-center text-sm text-ink-faint">Cargando…</p>;

  return (
    <div>
      <h1 className="mb-1 font-display text-2xl font-semibold tracking-tight">Resumen</h1>
      <p className="mb-5 text-sm text-ink-muted">Movimiento del día y del trimestre</p>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {ordenadas.map((it) => (
          <button
            key={it.id}
            onClick={() => onSelect(it.id)}
            className="rounded-xl border border-steel-800 bg-graphite-900 p-3 text-left transition-colors hover:border-steel-700"
          >
            <div className="mb-2 flex items-start justify-between gap-1">
              <span className="truncate text-sm font-medium text-ink">{it.razonSocial}</span>
              {seguidas.has(it.id) && <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />}
            </div>
            <Delta etiqueta="hoy" v={it.varDiaPct} />
            <Delta etiqueta="trim." v={it.varTrimestrePct} />
          </button>
        ))}
      </div>
    </div>
  );
}

function Delta({ etiqueta, v }: { etiqueta: string; v: number | null }) {
  const color = v === null ? 'text-ink-faint' : v >= 0 ? 'text-up' : 'text-down';
  const flecha = v === null ? '' : v >= 0 ? '▲' : '▼';
  return (
    <div className="flex items-center justify-between">
      <span className="text-[11px] text-ink-faint">{etiqueta}</span>
      <span className={`font-mono text-xs tnum ${color}`}>
        {v === null ? '—' : `${flecha} ${fmtPct(v)}`}
      </span>
    </div>
  );
}
