import type { ReactNode } from 'react';

export function Placeholder({ icon, titulo, detalle }: { icon: ReactNode; titulo: string; detalle: string }) {
  return (
    <div className="grid min-h-[60vh] place-items-center text-center">
      <div className="max-w-xs">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-steel-800 text-ink-muted">
          {icon}
        </div>
        <h2 className="font-display text-lg font-semibold text-ink">{titulo}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{detalle}</p>
      </div>
    </div>
  );
}
