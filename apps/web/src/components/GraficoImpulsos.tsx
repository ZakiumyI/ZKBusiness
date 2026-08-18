import { useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { TrendingUp } from 'lucide-react';
import { api } from '../api';

const RANGOS: { clave: string; label: string; dias: number }[] = [
  { clave: '7d', label: '7D', dias: 7 },
  { clave: '30d', label: '30D', dias: 30 },
  { clave: '90d', label: '90D', dias: 90 },
  { clave: 'todo', label: 'Todo', dias: 3650 },
];

export function GraficoImpulsos({ saldoActual }: { saldoActual: number }) {
  const [rango, setRango] = useState('30d');
  const [serie, setSerie] = useState<{ momento: string; saldo: number }[] | null>(null);

  useEffect(() => {
    const dias = RANGOS.find((r) => r.clave === rango)?.dias ?? 30;
    api.historialImpulsos(dias).then(setSerie).catch(() => setSerie([]));
  }, [rango]);

  const data = useMemo(() => {
    const base = (serie ?? []).map((p) => ({ t: p.momento.slice(0, 10), saldo: p.saldo }));
    // asegurar que el último punto sea el saldo actual "ahora"
    base.push({ t: 'ahora', saldo: saldoActual });
    return base;
  }, [serie, saldoActual]);

  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold text-ink"><TrendingUp size={15} className="text-accent" /> Tu progreso</h3>
        <div className="flex gap-1">
          {RANGOS.map((r) => (
            <button key={r.clave} onClick={() => setRango(r.clave)}
              className={'rounded px-2.5 py-1 text-xs transition-colors ' + (rango === r.clave ? 'bg-accent/15 text-accent' : 'text-ink-faint hover:text-ink')}>
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-steel-800 bg-graphite-900 p-3">
        {serie === null ? (
          <div className="flex h-44 items-center justify-center text-sm text-ink-faint">Cargando…</div>
        ) : data.length <= 1 ? (
          <div className="flex h-44 items-center justify-center text-sm text-ink-faint">Aún no hay movimientos en este rango.</div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="#23272F" vertical={false} />
              <XAxis dataKey="t" tick={{ fill: '#6B7280', fontSize: 11 }} tickLine={false} axisLine={{ stroke: '#2A2E37' }} minTickGap={40} tickFormatter={(f: string) => (f === 'ahora' ? 'ahora' : f.slice(5))} />
              <YAxis tick={{ fill: '#6B7280', fontSize: 11 }} tickLine={false} axisLine={false} width={48} domain={['auto', 'auto']} tickFormatter={(v: number) => v.toLocaleString('es-CL')} />
              <Tooltip contentStyle={{ background: '#16181D', border: '1px solid #2A2E37', borderRadius: 8, fontSize: 12, color: '#E8E9EC' }} labelStyle={{ color: '#9AA0AB' }} formatter={(v: number) => [v.toLocaleString('es-CL'), 'IMPULSOS']} />
              <Line type="monotone" dataKey="saldo" stroke="#5FD0C4" strokeWidth={1.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
