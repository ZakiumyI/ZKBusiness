import { useEffect, useState } from 'react';
import { FolderPlus, Folder, Check } from 'lucide-react';
import { api } from '../api';
import type { Carpeta } from '../types';

export function ModalGuardar({
  noticiaId, onGuardado, onClose,
}: {
  noticiaId: string;
  onGuardado: (carpetaId: string | null) => void;
  onClose: () => void;
}) {
  const [carpetas, setCarpetas] = useState<Carpeta[]>([]);
  const [creando, setCreando] = useState(false);
  const [nueva, setNueva] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => { api.carpetas().then((r) => setCarpetas(r.carpetas)).catch(() => setCarpetas([])); }, []);

  const guardar = async (carpetaId: string | null) => {
    setGuardando(true);
    try {
      await api.guardarNoticia(noticiaId, carpetaId);
      onGuardado(carpetaId);
      onClose();
    } finally { setGuardando(false); }
  };

  const crearYGuardar = async () => {
    const nombre = nueva.trim();
    if (!nombre) return;
    setGuardando(true);
    try {
      const c = await api.crearCarpeta(nombre);
      await api.guardarNoticia(noticiaId, c.id);
      onGuardado(c.id);
      onClose();
    } finally { setGuardando(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-5" onClick={onClose}>
      <div className="w-full max-w-sm rounded-t-2xl border border-steel-800 bg-graphite-900 p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold">Guardar en…</h3>
          <button onClick={onClose} className="text-ink-faint hover:text-ink">✕</button>
        </div>

        <button onClick={() => guardar(null)} disabled={guardando}
          className="mb-2 flex w-full items-center gap-3 rounded-lg border border-steel-800 px-3 py-2.5 text-sm text-ink hover:border-accent">
          <Folder size={16} className="text-ink-muted" /> Guardadas (sin carpeta)
        </button>

        {carpetas.map((c) => (
          <button key={c.id} onClick={() => guardar(c.id)} disabled={guardando}
            className="mb-2 flex w-full items-center gap-3 rounded-lg border border-steel-800 px-3 py-2.5 text-sm text-ink hover:border-accent">
            <Folder size={16} className="text-accent" />
            <span className="flex-1 text-left">{c.nombre}</span>
            <span className="text-xs text-ink-faint">{c.cuenta}</span>
          </button>
        ))}

        {creando ? (
          <div className="mt-3 flex gap-2">
            <input autoFocus value={nueva} onChange={(e) => setNueva(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && crearYGuardar()}
              placeholder="Nombre de la carpeta"
              className="flex-1 rounded-lg border border-steel-800 bg-graphite-950 px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none" />
            <button onClick={crearYGuardar} disabled={guardando || !nueva.trim()}
              className="rounded-lg bg-accent px-3 py-2 text-sm font-medium text-graphite-950 disabled:opacity-40">
              <Check size={16} />
            </button>
          </div>
        ) : (
          <button onClick={() => setCreando(true)}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-accent hover:bg-accent/5">
            <FolderPlus size={16} /> Nueva carpeta
          </button>
        )}
      </div>
    </div>
  );
}
