import { useMemo, useState } from 'react';
import type { AnalisisResp, IndicadorMeta } from '../types';
import { fmtIndicador, FAMILIAS } from '../format';

export function IndicadoresComparados({
  analisisA, analisisB, metaMap, nombreA, nombreB, onInfo,
}: {
  analisisA: AnalisisResp;
  analisisB: AnalisisResp;
  metaMap: Map<string, IndicadorMeta>;
  nombreA: string;
  nombreB: string;
  onInfo: (meta: IndicadorMeta) => void;
}) {
  const [verNA, setVerNA] = useState(false);

  const porFamilia = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const meta of metaMap.values()) {
      if (!m.has(meta.familia)) m.set(meta.familia, []);
      m.get(meta.familia)!.push(meta.clave);
    }
    return m;
  }, [metaMap]);

  const ambosNA = (c: string) => analisisA.indicadores[c] === undefined && analisisB.indicadores[c] === undefined;
  const totalNA = useMemo(() => [...metaMap.keys()].filter(ambosNA).length, [metaMap, analisisA, analisisB]);

  const celda = (a: AnalisisResp, c: string) => {
    const v = a.indicadores[c];
    return v === undefined
      ? <span className="text-xs text-ink-faint">—</span>
      : <span className="font-mono text-sm text-ink tnum">{fmtIndicador(c, v)}</span>;
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[1fr_auto_auto] items-center gap-3 px-4 text-[11px] text-ink-faint">
        <span />
        <span className="w-16 text-right text-accent">{corto(nombreA)}</span>
        <span className="w-16 text-right" style={{ color: '#E0A458' }}>{corto(nombreB)}</span>
      </div>

      {FAMILIAS.map(({ clave: fam, nombre }) => {
        const claves = (porFamilia.get(fam) ?? []).filter((c) => verNA || !ambosNA(c));
        if (claves.length === 0) return null;
        return (
          <section key={fam}>
            <h3 className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-ink-faint">{nombre}</h3>
            <div className="overflow-hidden rounded-xl border border-steel-800">
              {claves.map((clave, idx) => {
                const meta = metaMap.get(clave)!;
                return (
                  <div key={clave} className={'grid grid-cols-[1fr_auto_auto] items-center gap-3 bg-graphite-900 px-4 py-3 ' + (idx > 0 ? 'border-t border-steel-800' : '')}>
                    <div className="flex items-center gap-2">
                      <span className="text-ink">{meta.nombre}</span>
                      <button onClick={() => onInfo(meta)} className="text-ink-faint transition-colors hover:text-accent" aria-label={`Fórmula de ${meta.nombre}`}>
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-steel-700 text-[10px] leading-none">i</span>
                      </button>
                    </div>
                    <div className="w-16 text-right">{celda(analisisA, clave)}</div>
                    <div className="w-16 text-right">{celda(analisisB, clave)}</div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {totalNA > 0 && (
        <button onClick={() => setVerNA((v) => !v)}
          className="w-full rounded-lg border border-steel-800 py-2 text-xs text-ink-muted transition-colors hover:border-steel-700 hover:text-ink">
          {verNA ? 'Ocultar los que no aplican a ninguna' : `Ver ${totalNA} que no aplican a ninguna`}
        </button>
      )}
    </div>
  );
}

function corto(nombre: string): string {
  return nombre.split(' ')[0].slice(0, 8);
}
