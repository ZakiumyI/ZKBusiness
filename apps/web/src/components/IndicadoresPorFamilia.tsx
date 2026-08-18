import { useMemo, useState } from 'react';
import type { AnalisisResp, IndicadorMeta } from '../types';
import { fmtIndicador, FAMILIAS } from '../format';

export function IndicadoresPorFamilia({
  analisis, metaMap, onInfo,
}: {
  analisis: AnalisisResp;
  metaMap: Map<string, IndicadorMeta>;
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

  const totalNA = useMemo(
    () => [...metaMap.keys()].filter((c) => analisis.indicadores[c] === undefined).length,
    [metaMap, analisis],
  );

  return (
    <div className="space-y-5">
      {FAMILIAS.map(({ clave: fam, nombre }) => {
        const claves = (porFamilia.get(fam) ?? []).filter(
          (c) => verNA || analisis.indicadores[c] !== undefined,
        );
        if (claves.length === 0) return null;
        return (
          <section key={fam}>
            <h3 className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-ink-faint">{nombre}</h3>
            <div className="overflow-hidden rounded-xl border border-steel-800">
              {claves.map((clave, idx) => {
                const meta = metaMap.get(clave)!;
                const valor = analisis.indicadores[clave];
                const na = analisis.na[clave];
                const disponible = valor !== undefined;
                return (
                  <div key={clave} className={'flex items-center justify-between gap-3 bg-graphite-900 px-4 py-3 ' + (idx > 0 ? 'border-t border-steel-800' : '')}>
                    <div className="flex items-center gap-2">
                      <span className={disponible ? 'text-ink' : 'text-ink-faint'}>{meta.nombre}</span>
                      <button onClick={() => onInfo(meta)} className="text-ink-faint transition-colors hover:text-accent" aria-label={`Fórmula de ${meta.nombre}`}>
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-steel-700 text-[10px] leading-none">i</span>
                      </button>
                    </div>
                    {disponible ? (
                      <span className="font-mono text-sm text-ink tnum">{fmtIndicador(clave, valor)}</span>
                    ) : (
                      <span className="text-xs text-ink-faint" title={na ? `falta: ${na.join(', ')}` : ''}>no aplica</span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {totalNA > 0 && (
        <button
          onClick={() => setVerNA((v) => !v)}
          className="w-full rounded-lg border border-steel-800 py-2 text-xs text-ink-muted transition-colors hover:border-steel-700 hover:text-ink"
        >
          {verNA ? 'Ocultar los que no aplican' : `Ver ${totalNA} que no aplican a esta empresa`}
        </button>
      )}
    </div>
  );
}
