import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, X } from 'lucide-react';

// Botón "?" que abre una tarjeta explicativa. La primera vez que se entra a la
// sección (por `clave`), se abre sola. Luego queda a un toque del botón "?".
// `suprimir` evita que se auto-abra mientras hay otro modal encima (ej. tutorial).
export function AyudaSeccion({ clave, titulo, suprimir = false, children }: {
  clave: string; titulo: string; suprimir?: boolean; children: React.ReactNode;
}) {
  const storageKey = 'zkb_ayuda_' + clave;
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    if (suprimir) return;
    try { if (!localStorage.getItem(storageKey)) setAbierto(true); } catch { /* */ }
  }, [storageKey, suprimir]);

  const cerrar = () => {
    try { localStorage.setItem(storageKey, '1'); } catch { /* */ }
    setAbierto(false);
  };

  return (
    <>
      <button onClick={() => setAbierto(true)} title="¿Qué es esto?" className="text-ink-faint transition-colors hover:text-accent">
        <HelpCircle size={16} />
      </button>
      {abierto && createPortal(
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-5" onClick={cerrar}>
          <div className="w-full max-w-sm rounded-2xl border border-steel-800 bg-graphite-900 p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-ink">{titulo}</h3>
              <button onClick={cerrar} className="text-ink-faint hover:text-ink"><X size={16} /></button>
            </div>
            <div className="space-y-2 text-sm leading-relaxed text-ink-muted">{children}</div>
            <button onClick={cerrar} className="mt-4 w-full rounded-lg bg-accent py-2 text-sm font-medium text-graphite-950 hover:opacity-90">
              Entendido
            </button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
