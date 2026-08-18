import { useMemo, useState } from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts';
import type { PrecioPunto } from '../types';

const RANGOS: { clave: string; label: string; dias: number }[] = [
  { clave: '1m', label: '1M', dias: 30 },
  { clave: '3m', label: '3M', dias: 90 },
  { clave: '6m', label: '6M', dias: 180 },
  { clave: '1a', label: '1A', dias: 365 },
];

export function GraficoPrecios({ serie }: { serie: PrecioPunto[] }) {
  const [rango, setRango] = useState('6m');

  const data = useMemo(() => {
    const dias = RANGOS.find((r) => r.clave === rango)?.dias ?? 180;
    const corte = new Date();
    corte.setDate(corte.getDate() - dias);
    const iso = corte.toISOString().slice(0, 10);
    return serie.filter((p) => p.fecha >= iso);
  }, [serie, rango]);

  if (serie.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-xl border border-steel-800 bg-graphite-900 text-sm text-ink-faint">
        Sin datos de precio para esta empresa.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-steel-800 bg-graphite-900 p-4">
      <div className="mb-3 flex justify-end gap-1">
        {RANGOS.map((r) => (
          <button
            key={r.clave}
            onClick={() => setRango(r.clave)}
            className={
              'rounded px-2.5 py-1 text-xs transition-colors ' +
              (rango === r.clave ? 'bg-accent/15 text-accent' : 'text-ink-faint hover:text-ink')
            }
          >
            {r.label}
          </button>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#23272F" vertical={false} />
          <XAxis
            dataKey="fecha"
            tick={{ fill: '#6B7280', fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: '#2A2E37' }}
            minTickGap={40}
            tickFormatter={(f: string) => f.slice(5)}
          />
          <YAxis
            tick={{ fill: '#6B7280', fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={52}
            domain={['auto', 'auto']}
            tickFormatter={(v: number) => v.toLocaleString('es-CL')}
          />
          <Tooltip
            contentStyle={{
              background: '#16181D', border: '1px solid #2A2E37', borderRadius: 8,
              fontSize: 12, color: '#E8E9EC',
            }}
            labelStyle={{ color: '#9AA0AB' }}
            formatter={(v: number) => [`$${v.toLocaleString('es-CL')}`, 'cierre']}
          />
          <Line type="monotone" dataKey="cierre" stroke="#5FD0C4" strokeWidth={1.5} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
