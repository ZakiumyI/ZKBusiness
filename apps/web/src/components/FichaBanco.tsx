import { useEffect, useState } from 'react';
import { api } from '../api';
import type { BancoResp } from '../types';

const MESES = ['', 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const clp = new Intl.NumberFormat('es-CL');

function fmt(v: number, unidad: 'monto' | 'pct'): string {
  if (unidad === 'pct') return `${v.toFixed(2)}%`;
  return `MM$ ${clp.format(Math.round(v / 1e6))}`; // montos en millones de pesos
}

export function FichaBanco({ empresaId }: { empresaId: string }) {
  const [data, setData] = useState<BancoResp | null>(null);

  useEffect(() => {
    api.indicadoresBanco(empresaId).then(setData).catch(() => setData(null));
  }, [empresaId]);

  if (data && !data.disponible) {
    return (
      <div className="rounded-2xl border border-steel-800 bg-graphite-900 p-5">
        <h2 className="mb-2 font-display text-lg font-semibold">Análisis bancario</h2>
        <p className="text-sm leading-relaxed text-ink-muted">
          Los bancos reportan con contabilidad bancaria (intereses, provisiones, colocaciones,
          depósitos). Aún no hay indicadores cargados para este banco; se actualizan cada mes.
        </p>
      </div>
    );
  }
  if (!data) return null;

  return (
    <div className="rounded-2xl border border-steel-800 bg-graphite-900 p-5">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-display text-lg font-semibold">Indicadores del banco</h2>
        <span className="text-xs text-ink-faint">acumulado a {MESES[data.periodo!.mes]} {data.periodo!.anio}</span>
      </div>

      <div className="space-y-4">
        {data.grupos!.map((g) => (
          <div key={g.grupo}>
            <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-ink-faint">{g.grupo}</h3>
            <div className="space-y-1">
              {g.items.map((it) => (
                <div key={it.clave} className="flex items-center justify-between border-b border-steel-800/40 py-1 text-sm">
                  <span className="text-ink-muted">{it.nombre}</span>
                  <span className={'font-mono tnum ' + (it.valor < 0 ? 'text-down' : 'text-ink')}>{fmt(it.valor, it.unidad)}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-4 text-[11px] leading-relaxed text-ink-faint">
        Fuente:{' '}
        <a href={data.fuenteUrl} target="_blank" rel="noreferrer" className="underline hover:text-ink-muted">
          Comisión para el Mercado Financiero (CMF)
        </a>. Montos acumulados del ejercicio, en millones de pesos.
      </p>
    </div>
  );
}
