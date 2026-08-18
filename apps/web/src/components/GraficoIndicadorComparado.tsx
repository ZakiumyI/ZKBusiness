import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts';
import { fmtIndicador } from '../format';

interface Punto { label: string; a?: number; b?: number }

export function GraficoIndicadorComparado({
  puntos, clave, nombreA, nombreB,
}: {
  puntos: Punto[];
  clave: string;
  nombreA: string;
  nombreB: string;
}) {
  if (puntos.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-steel-800 bg-graphite-900 text-sm text-ink-faint">
        Sin serie de este indicador para comparar.
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-steel-800 bg-graphite-900 p-4">
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={puntos} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#23272F" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: '#6B7280', fontSize: 11 }} tickLine={false} axisLine={{ stroke: '#2A2E37' }} />
          <YAxis tick={{ fill: '#6B7280', fontSize: 11 }} tickLine={false} axisLine={false} width={52} domain={['auto', 'auto']} tickFormatter={(v: number) => fmtIndicador(clave, v)} />
          <Tooltip
            contentStyle={{ background: '#16181D', border: '1px solid #2A2E37', borderRadius: 8, fontSize: 12, color: '#E8E9EC' }}
            labelStyle={{ color: '#9AA0AB' }}
            formatter={(v: number, name: string) => [fmtIndicador(clave, v), name]}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="a" name={nombreA} stroke="#5FD0C4" strokeWidth={1.5} dot={{ r: 2, fill: '#5FD0C4' }} connectNulls />
          <Line type="monotone" dataKey="b" name={nombreB} stroke="#E0A458" strokeWidth={1.5} dot={{ r: 2, fill: '#E0A458' }} connectNulls />
        </LineChart>
      </ResponsiveContainer>
      <p className="mt-2 text-center text-[11px] text-ink-faint">por trimestre · flujos de-acumulados</p>
    </div>
  );
}
