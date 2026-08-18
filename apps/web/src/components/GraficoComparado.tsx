import { useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts';
import type { PrecioPunto } from '../types';
import { fmtPeso } from '../format';

const RANGOS = [
  { clave: '1m', label: '1M', dias: 30 },
  { clave: '3m', label: '3M', dias: 90 },
  { clave: '6m', label: '6M', dias: 180 },
  { clave: '1a', label: '1A', dias: 365 },
];

export function GraficoComparado({
  serieA, serieB, nombreA, nombreB,
}: {
  serieA: PrecioPunto[];
  serieB: PrecioPunto[];
  nombreA: string;
  nombreB: string;
}) {
  const [rango, setRango] = useState('6m');
  const [modo, setModo] = useState<'rendimiento' | 'precio'>('rendimiento');
  const [info, setInfo] = useState(false);

  const data = useMemo(() => {
    const dias = RANGOS.find((r) => r.clave === rango)?.dias ?? 180;
    const corte = new Date();
    corte.setDate(corte.getDate() - dias);
    const iso = corte.toISOString().slice(0, 10);
    const fa = serieA.filter((p) => p.fecha >= iso);
    const fb = serieB.filter((p) => p.fecha >= iso);
    const baseA = fa[0]?.cierre;
    const baseB = fb[0]?.cierre;
    const mapa = new Map<string, { fecha: string; a?: number; b?: number }>();
    fa.forEach((p) => {
      const o = mapa.get(p.fecha) ?? { fecha: p.fecha };
      o.a = modo === 'precio' ? p.cierre : (baseA ? (p.cierre / baseA) * 100 : undefined);
      mapa.set(p.fecha, o);
    });
    fb.forEach((p) => {
      const o = mapa.get(p.fecha) ?? { fecha: p.fecha };
      o.b = modo === 'precio' ? p.cierre : (baseB ? (p.cierre / baseB) * 100 : undefined);
      mapa.set(p.fecha, o);
    });
    return [...mapa.values()].sort((x, y) => x.fecha.localeCompare(y.fecha));
  }, [serieA, serieB, rango, modo]);

  const fmtVal = (v: number) =>
    modo === 'precio' ? fmtPeso(v) : `${v >= 100 ? '+' : ''}${(v - 100).toFixed(1)}%`;

  return (
    <div className="rounded-xl border border-steel-800 bg-graphite-900 p-4">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex gap-1">
          <button onClick={() => setModo('rendimiento')}
            className={'rounded px-2.5 py-1 text-xs transition-colors ' + (modo === 'rendimiento' ? 'bg-accent/15 text-accent' : 'text-ink-faint hover:text-ink')}>
            Rendimiento
          </button>
          <button onClick={() => setModo('precio')}
            className={'rounded px-2.5 py-1 text-xs transition-colors ' + (modo === 'precio' ? 'bg-accent/15 text-accent' : 'text-ink-faint hover:text-ink')}>
            Precio
          </button>
        </div>
        <div className="flex gap-1">
          {RANGOS.map((r) => (
            <button key={r.clave} onClick={() => setRango(r.clave)}
              className={'rounded px-2.5 py-1 text-xs transition-colors ' + (rango === r.clave ? 'bg-accent/15 text-accent' : 'text-ink-faint hover:text-ink')}>
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mb-2 flex items-center gap-1.5">
        <p className="text-[11px] text-ink-faint">
          {modo === 'rendimiento'
            ? 'base 100 al inicio · compara cuánto rindió cada una en el período'
            : 'precio de cierre · el último valor no depende de la ventana'}
        </p>
        <button onClick={() => setInfo((v) => !v)} className="text-ink-faint hover:text-ink" aria-label="Explicación">
          <Info size={12} />
        </button>
      </div>
      {info && (
        <div className="mb-3 rounded-lg border border-steel-800 bg-graphite-950 p-3 text-[11px] leading-relaxed text-ink-muted">
          En modo <span className="text-accent">Rendimiento</span> cada línea parte en 100 al inicio de la ventana, así que
          mide cuánto subió o bajó <em>en ese período</em>. Por eso el orden del último punto puede cambiar entre 6M y 1A:
          una empresa puede rendir más en 6 meses pero menos en un año. No es un error — es rendimiento del período, no precio.
          Si quieres el valor real (que no cambia con la ventana), usa el modo <span className="text-accent">Precio</span>.
        </div>
      )}
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#23272F" vertical={false} />
          <XAxis dataKey="fecha" tick={{ fill: '#6B7280', fontSize: 11 }} tickLine={false} axisLine={{ stroke: '#2A2E37' }} minTickGap={40} tickFormatter={(f: string) => f.slice(5)} />
          <YAxis tick={{ fill: '#6B7280', fontSize: 11 }} tickLine={false} axisLine={false} width={modo === 'precio' ? 56 : 40} domain={['auto', 'auto']} tickFormatter={(v: number) => (modo === 'precio' ? fmtPeso(v) : String(v))} />
          <Tooltip
            contentStyle={{ background: '#16181D', border: '1px solid #2A2E37', borderRadius: 8, fontSize: 12, color: '#E8E9EC' }}
            labelStyle={{ color: '#9AA0AB' }}
            formatter={(v: number, name: string) => [fmtVal(v), name]}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="a" name={nombreA} stroke="#5FD0C4" strokeWidth={1.5} dot={false} connectNulls />
          <Line type="monotone" dataKey="b" name={nombreB} stroke="#E0A458" strokeWidth={1.5} dot={false} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
