import { useEffect, useState } from 'react';
import { api } from '../api';
import { iconoSrc, gradienteNivel } from '../iconos';

interface IconoUsuario {
  clave: string; familia: string; nombre: string; subtitulo: string | null;
  archivo: string; nivel: number; totalNiveles: number; color: string;
  desbloqueado: boolean; rareza: number;
}

const HEX = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';

export function ModalIconos({
  actual, onElegir, onClose,
}: {
  actual: string | null;
  onElegir: (id: string) => void;
  onClose: () => void;
}) {
  const [iconos, setIconos] = useState<IconoUsuario[] | null>(null);

  useEffect(() => {
    api.iconos().then(setIconos).catch(() => setIconos([]));
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5" onClick={onClose}>
      <div className="max-h-[80vh] w-full max-w-sm overflow-y-auto rounded-2xl border border-steel-800 bg-graphite-900 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold">Elige tu ícono</h3>
          <button onClick={onClose} className="text-ink-faint hover:text-ink" aria-label="Cerrar">✕</button>
        </div>

        {!iconos ? (
          <p className="py-8 text-center text-sm text-ink-faint">Cargando…</p>
        ) : (
          <>
            <div className="grid grid-cols-4 gap-3">
              {iconos.map((ic) => {
                const elegible = ic.desbloqueado;
                return (
                  <button
                    key={ic.clave}
                    disabled={!elegible}
                    onClick={() => { if (elegible) { onElegir(ic.clave); onClose(); } }}
                    className={
                      'relative aspect-square rounded-xl border p-1 transition-colors ' +
                      (actual === ic.clave ? 'border-accent bg-accent/10'
                        : elegible ? 'border-steel-800 hover:border-steel-700 hover:bg-graphite-850'
                        : 'cursor-not-allowed border-steel-800/50')
                    }
                    title={elegible ? `${ic.nombre} · Nivel ${ic.nivel}` : `${ic.nombre} · bloqueado`}
                  >
                    <div className="absolute inset-1" style={{ clipPath: HEX, background: gradienteNivel(ic.nivel) }} />
                    <img
                      src={iconoSrc(ic.clave)}
                      alt={ic.nombre}
                      className={'absolute inset-0 m-auto h-10 w-10 object-contain ' + (elegible ? '' : 'opacity-40')}
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                    />
                  </button>
                );
              })}
            </div>
            <p className="mt-4 text-[11px] text-ink-faint">Solo puedes usar íconos que hayas desbloqueado completando misiones.</p>
          </>
        )}
      </div>
    </div>
  );
}
