import { useEffect, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { api } from '../api';
import type { IndicadorMeta } from '../types';
import { FichaEmpresa } from './FichaEmpresa';

// Muestra la ficha completa de una empresa encima del juego (T2/T3).
// Al cerrar, el juego queda intacto detrás — no cambia de pestaña.
export function FichaOverlay({ id, onClose }: { id: string; onClose: () => void }) {
  const [metaMap, setMetaMap] = useState<Map<string, IndicadorMeta>>(new Map());
  useEffect(() => {
    api.catalogoIndicadores()
      .then((l) => setMetaMap(new Map(l.map((m) => [m.clave, m]))))
      .catch(() => { /* noop */ });
  }, []);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-graphite-950">
      <div className="sticky top-0 z-10 flex items-center border-b border-steel-800 bg-graphite-950/95 px-4 py-3 backdrop-blur">
        <button onClick={onClose} className="flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
          <ChevronLeft size={18} /> Volver al juego
        </button>
      </div>
      <div className="mx-auto max-w-2xl p-4">
        <FichaEmpresa id={id} metaMap={metaMap} onBack={onClose} />
      </div>
    </div>
  );
}
