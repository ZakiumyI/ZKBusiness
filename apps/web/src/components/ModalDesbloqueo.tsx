import { iconoSrc, gradienteNivel, nombreIcono } from '../iconos';

const HEX = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';

// Modal que celebra el desbloqueo de una insignia (primera vez, nivel 1).
export function ModalDesbloqueo({ icono, onClose }: { icono: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-6" onClick={onClose}>
      <div className="w-full max-w-xs rounded-2xl border border-accent/30 bg-graphite-900 p-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}>
        <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.2em] text-accent">Nueva insignia</p>
        <h3 className="mb-5 font-display text-lg font-semibold text-ink">¡Insignia desbloqueada!</h3>

        {/* hexágono grande con brillo */}
        <div className="relative mx-auto h-28 w-28">
          <div className="absolute -inset-2 rounded-full bg-accent/20 blur-xl" />
          <div className="absolute inset-0" style={{ clipPath: HEX, background: gradienteNivel(1) }} />
          <img src={iconoSrc(icono)} alt="" className="absolute inset-0 m-auto h-20 w-20 object-contain"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
        </div>

        <p className="mt-4 font-display text-xl font-semibold text-ink">{nombreIcono(icono)}</p>
        <p className="mt-1 text-xs text-ink-muted">Nivel 1 · Común</p>
        <p className="mt-3 text-[11px] text-ink-faint">Súbela de nivel completando más de esta misión. Puedes usarla como tu ícono de perfil.</p>

        <button onClick={onClose}
          className="mt-5 w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-graphite-950 hover:opacity-90">
          ¡Genial!
        </button>
      </div>
    </div>
  );
}
