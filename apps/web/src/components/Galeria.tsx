import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { iconoSrc, gradienteNivel } from '../iconos';

interface IconoUsuario {
  clave: string; familia: string; nombre: string; subtitulo: string | null;
  archivo: string; nivel: number; totalNiveles: number; color: string;
  desbloqueado: boolean; rareza: number;
}

const HEX = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';

// rareza por nivel alcanzado (siempre tiene sentido, no depende de cuántos usuarios haya)
const RAREZA = ['', 'Común', 'Poco común', 'Raro', 'Épico', 'Legendario'];
const RAREZA_COLOR = ['', 'text-ink-muted', 'text-[#F5B840]', 'text-[#46A758]', 'text-[#4CC3E0]', 'text-[#9B6DDA]'];

type Orden = 'progreso' | 'nivel' | 'nombre';

export function Galeria() {
  const [iconos, setIconos] = useState<IconoUsuario[] | null>(null);
  const [orden, setOrden] = useState<Orden>('progreso');

  useEffect(() => {
    api.iconos().then(setIconos).catch(() => setIconos([]));
  }, []);

  const ordenados = useMemo(() => {
    if (!iconos) return [];
    const arr = [...iconos];
    if (orden === 'nombre') arr.sort((a, b) => a.nombre.localeCompare(b.nombre));
    else if (orden === 'nivel') arr.sort((a, b) => b.nivel - a.nivel || a.nombre.localeCompare(b.nombre));
    else arr.sort((a, b) => Number(b.desbloqueado) - Number(a.desbloqueado) || b.nivel - a.nivel || a.nombre.localeCompare(b.nombre));
    return arr;
  }, [iconos, orden]);

  if (!iconos) return <p className="py-8 text-center text-sm text-ink-faint">Cargando insignias…</p>;

  const desbloqueados = iconos.filter((i) => i.desbloqueado).length;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold">Insignias</h2>
          <p className="text-xs text-ink-faint">{desbloqueados} de {iconos.length} desbloqueadas</p>
        </div>
        <div className="flex gap-1 rounded-lg border border-steel-800 bg-graphite-950 p-0.5 text-xs">
          {([['progreso', 'Progreso'], ['nivel', 'Nivel'], ['nombre', 'A-Z']] as [Orden, string][]).map(([k, label]) => (
            <button key={k} onClick={() => setOrden(k)}
              className={'rounded-md px-2 py-1 transition-colors ' +
                (orden === k ? 'bg-steel-800 text-ink' : 'text-ink-faint hover:text-ink-muted')}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {ordenados.map((ic) => (
          <div key={ic.clave}
            className={'flex flex-col items-center rounded-xl border p-3 text-center transition-colors ' +
              (ic.desbloqueado ? 'border-steel-800 bg-graphite-850' : 'border-steel-800/60 bg-graphite-900')}>
            {/* hexágono con PNG grande */}
            <div className="relative h-20 w-20">
              <div className="absolute inset-0" style={{ clipPath: HEX, background: gradienteNivel(ic.nivel) }} />
              <img
                src={iconoSrc(ic.clave)}
                alt={ic.nombre}
                className={'absolute inset-0 m-auto h-14 w-14 object-contain ' + (ic.desbloqueado ? '' : 'opacity-30 grayscale')}
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              />
            </div>

            <p className={'mt-2 text-xs font-semibold leading-tight ' + (ic.desbloqueado ? 'text-ink' : 'text-ink-faint')}>
              {ic.nombre}
            </p>
            {ic.desbloqueado ? (
              <p className={'mt-0.5 text-[10px] font-medium ' + RAREZA_COLOR[ic.nivel]}>
                {RAREZA[ic.nivel]} · Nv {ic.nivel}/{ic.totalNiveles}
              </p>
            ) : (
              <p className="mt-0.5 text-[10px] text-ink-faint">Bloqueada</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
