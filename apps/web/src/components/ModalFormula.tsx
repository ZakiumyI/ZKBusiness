import { useEffect } from 'react';
import katex from 'katex';
import type { IndicadorMeta } from '../types';

export function ModalFormula({ meta, onClose }: { meta: IndicadorMeta; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const html = katex.renderToString(meta.latex, { throwOnError: false, displayMode: true });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-steel-800 bg-graphite-900 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h3 className="font-display text-lg font-semibold text-ink">{meta.nombre}</h3>
          <button onClick={onClose} className="text-ink-faint hover:text-ink" aria-label="Cerrar">✕</button>
        </div>

        {meta.descripcion && (
          <p className="mb-5 text-sm leading-relaxed text-ink-muted">{meta.descripcion}</p>
        )}

        <div className="mb-4 text-xs uppercase tracking-wider text-ink-faint">Cómo se calcula</div>
        <div
          className="overflow-x-auto rounded-lg border border-steel-800 bg-graphite-950 px-4 py-5 text-center text-ink"
          dangerouslySetInnerHTML={{ __html: html }}
        />

        {meta.nota && (
          <p className="mt-4 text-xs leading-relaxed text-ink-faint">{meta.nota}</p>
        )}
        {meta.dependencia === 'precio' && (
          <p className="mt-3 text-xs text-ink-faint">Requiere precio de mercado.</p>
        )}
      </div>
    </div>
  );
}
