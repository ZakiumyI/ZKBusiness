export function ModalConfirmar({
  titulo, mensaje, confirmarLabel = 'Sí, quitar', onConfirmar, onClose,
}: {
  titulo: string;
  mensaje: string;
  confirmarLabel?: string;
  onConfirmar: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5" onClick={onClose}>
      <div className="w-full max-w-xs rounded-2xl border border-steel-800 bg-graphite-900 p-5 text-center" onClick={(e) => e.stopPropagation()}>
        <h3 className="mb-2 font-display text-base font-semibold">{titulo}</h3>
        <p className="mb-5 text-sm text-ink-muted">{mensaje}</p>
        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 rounded-lg border border-steel-700 py-2.5 text-sm text-ink hover:border-steel-600">
            Cancelar
          </button>
          <button onClick={() => { onConfirmar(); onClose(); }} className="flex-1 rounded-lg bg-down py-2.5 text-sm font-medium text-graphite-950 hover:opacity-90">
            {confirmarLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
