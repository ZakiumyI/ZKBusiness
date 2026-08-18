import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer, ComposedChart, Area, Line, LineChart, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine,
} from 'recharts';
import { api } from '../api';
import type { Historia, EmpresaHistoriaPunto } from '../types';
import { fmtPeso } from '../format';
import { IconoEmpresa } from './IconoEmpresa';

type Vista = 'cartera' | 'empresa' | 'balance';

const RANGOS = [
  { clave: '1m', label: '1M', dias: 30 },
  { clave: '3m', label: '3M', dias: 90 },
  { clave: '6m', label: '6M', dias: 180 },
  { clave: '1a', label: '1A', dias: 365 },
  { clave: 'todo', label: 'Todo', dias: 100000 },
];

// dominio ajustado a la variación real (con un pequeño margen)
function dominio(vals: number[], incluirCero = false): [number, number] | undefined {
  if (vals.length === 0) return undefined;
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  if (incluirCero) { min = Math.min(min, 0); max = Math.max(max, 0); }
  const margen = (max - min) * 0.06 || Math.abs(max) * 0.06 || 1;
  return [Math.floor(min - margen), Math.ceil(max + margen)];
}

function desdeRango(rango: string): string {
  const dias = RANGOS.find((r) => r.clave === rango)?.dias ?? 100000;
  const d = new Date();
  d.setDate(d.getDate() - dias);
  return d.toISOString().slice(0, 10);
}

export function SimuladorGraficas() {
  const [historia, setHistoria] = useState<Historia | null>(null);
  const [vista, setVista] = useState<Vista>('cartera');
  const [rango, setRango] = useState('todo');
  const [empresaSel, setEmpresaSel] = useState<string>('');
  const [serieEmp, setSerieEmp] = useState<EmpresaHistoriaPunto[] | null>(null);

  useEffect(() => { api.historia().then(setHistoria).catch(() => setHistoria(null)); }, []);

  useEffect(() => {
    if (vista === 'empresa' && empresaSel) {
      setSerieEmp(null);
      api.historiaEmpresa(empresaSel).then((r) => setSerieEmp(r.serie)).catch(() => setSerieEmp([]));
    }
  }, [vista, empresaSel]);

  // primera empresa por defecto al entrar a "por empresa"
  useEffect(() => {
    if (vista === 'empresa' && !empresaSel && historia?.resumen.length) {
      setEmpresaSel(historia.resumen[0].empresaId);
    }
  }, [vista, empresaSel, historia]);

  const maxAbs = useMemo(
    () => Math.max(1, ...(historia?.resumen ?? []).map((r) => Math.abs(r.ganancia))),
    [historia],
  );

  const desde = desdeRango(rango);
  const serieCartera = useMemo(
    () => (historia?.serie ?? []).filter((p) => p.fecha >= desde),
    [historia, desde],
  );
  const domCartera = useMemo(
    () => dominio(serieCartera.flatMap((p) => [p.valorTotal, p.aportado])),
    [serieCartera],
  );
  const serieEmpF = useMemo(
    () => (serieEmp ?? []).filter((p) => p.fecha >= desde),
    [serieEmp, desde],
  );
  const domEmp = useMemo(
    () => dominio(serieEmpF.map((p) => p.ganancia), true),
    [serieEmpF],
  );

  if (historia === null) return <p className="py-6 text-center text-sm text-ink-faint">Cargando gráficas…</p>;
  if (historia.serie.length === 0) {
    return <p className="rounded-xl border border-steel-800 bg-graphite-900 p-4 text-center text-sm text-ink-faint">Aún no hay historial. Compra algo y vuelve mañana para ver tu evolución.</p>;
  }

  const nombreSel = historia.resumen.find((r) => r.empresaId === empresaSel)?.razonSocial ?? '';
  const balance = [...historia.resumen].filter((r) => r.ganancia !== 0).slice(0, 10);

  return (
    <div className="rounded-2xl border border-steel-800 bg-graphite-900 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1">
          {([['cartera', 'Cartera'], ['empresa', 'Por empresa'], ['balance', 'Balance']] as [Vista, string][]).map(([v, label]) => (
            <button key={v} onClick={() => setVista(v)}
              className={'rounded-lg px-3 py-1.5 text-xs transition-colors ' + (vista === v ? 'bg-accent/15 text-accent' : 'text-ink-faint hover:text-ink')}>
              {label}
            </button>
          ))}
        </div>
        {vista !== 'balance' && (
          <div className="flex gap-1">
            {RANGOS.map((r) => (
              <button key={r.clave} onClick={() => setRango(r.clave)}
                className={'rounded px-2 py-1 text-xs transition-colors ' + (rango === r.clave ? 'bg-accent/15 text-accent' : 'text-ink-faint hover:text-ink')}>
                {r.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {vista === 'cartera' && (
        <>
          <p className="mb-2 text-[11px] text-ink-faint">valor total de tu cartera vs. lo que has aportado</p>
          <ResponsiveContainer width="100%" height={240}>
            <ComposedChart data={serieCartera} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="gTotal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#5FD0C4" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#5FD0C4" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#23272F" vertical={false} />
              <XAxis dataKey="fecha" tick={{ fill: '#6B7280', fontSize: 10 }} tickLine={false} axisLine={{ stroke: '#2A2E37' }} minTickGap={40} tickFormatter={(f: string) => f.slice(5)} />
              <YAxis tick={{ fill: '#6B7280', fontSize: 10 }} tickLine={false} axisLine={false} width={54} domain={domCartera ?? ['auto', 'auto']} allowDataOverflow tickFormatter={(v: number) => fmtPeso(v)} />
              <Tooltip contentStyle={{ background: '#16181D', border: '1px solid #2A2E37', borderRadius: 8, fontSize: 12, color: '#E8E9EC' }} labelStyle={{ color: '#9AA0AB' }} formatter={(v: number, n: string) => [fmtPeso(v), n === 'valorTotal' ? 'Valor total' : 'Aportado']} />
              <Area type="monotone" dataKey="valorTotal" stroke="#5FD0C4" strokeWidth={1.5} fill="url(#gTotal)" />
              <Line type="monotone" dataKey="aportado" stroke="#6B7280" strokeWidth={1} strokeDasharray="4 3" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </>
      )}

      {vista === 'empresa' && (
        <>
          <select value={empresaSel} onChange={(e) => setEmpresaSel(e.target.value)}
            className="mb-3 rounded-lg border border-steel-800 bg-graphite-950 px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none">
            {historia.resumen.map((r) => <option key={r.empresaId} value={r.empresaId}>{r.razonSocial}</option>)}
          </select>
          <p className="mb-2 text-[11px] text-ink-faint">cuánto has ganado o perdido con {nombreSel} en el tiempo</p>
          {serieEmp === null ? (
            <p className="py-10 text-center text-sm text-ink-faint">Cargando…</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={serieEmpF} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#23272F" vertical={false} />
                <XAxis dataKey="fecha" tick={{ fill: '#6B7280', fontSize: 10 }} tickLine={false} axisLine={{ stroke: '#2A2E37' }} minTickGap={40} tickFormatter={(f: string) => f.slice(5)} />
                <YAxis tick={{ fill: '#6B7280', fontSize: 10 }} tickLine={false} axisLine={false} width={54} domain={domEmp ?? ['auto', 'auto']} allowDataOverflow tickFormatter={(v: number) => fmtPeso(v)} />
                <Tooltip contentStyle={{ background: '#16181D', border: '1px solid #2A2E37', borderRadius: 8, fontSize: 12, color: '#E8E9EC' }} labelStyle={{ color: '#9AA0AB' }} formatter={(v: number) => [fmtPeso(v), 'Ganancia']} />
                <ReferenceLine y={0} stroke="#3A3E47" />
                <Line type="monotone" dataKey="ganancia" stroke="#5FD0C4" strokeWidth={1.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </>
      )}

      {vista === 'balance' && (
        <>
          <p className="mb-3 text-[11px] text-ink-faint">con qué empresas ganaste o perdiste más (realizado + no realizado)</p>
          {balance.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-faint">Aún no hay resultados por empresa.</p>
          ) : (
            <div className="space-y-2">
              {balance.map((r) => {
                const pos = r.ganancia >= 0;
                const ancho = (Math.abs(r.ganancia) / maxAbs) * 100;
                return (
                  <div key={r.empresaId} className="flex items-center gap-2">
                    <IconoEmpresa nombre={r.razonSocial} sector={r.sector} size={24} />
                    <div className="w-24 shrink-0 truncate text-xs text-ink-muted">{r.razonSocial}</div>
                    <div className="relative h-5 flex-1 rounded bg-graphite-950">
                      <div className={'absolute inset-y-0 rounded ' + (pos ? 'left-0 bg-up/70' : 'left-0 bg-down/70')} style={{ width: `${ancho}%` }} />
                    </div>
                    <div className={'w-24 shrink-0 text-right font-mono text-xs tnum ' + (pos ? 'text-up' : 'text-down')}>
                      {pos ? '+' : '−'}{fmtPeso(Math.abs(r.ganancia))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
