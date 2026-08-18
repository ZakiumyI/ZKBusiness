import { useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, Bookmark, Trash2 } from 'lucide-react';
import { api } from '../api';
import type { NoticiaItem, Carpeta } from '../types';
import { IconoEmpresa } from './IconoEmpresa';
import { ModalConfirmar } from './ModalConfirmar';

export function Guardadas({ onClose }: { onClose: () => void }) {
  const [carpetas, setCarpetas] = useState<Carpeta[]>([]);
  const [total, setTotal] = useState(0);
  const [sel, setSel] = useState<string>('todas'); // 'todas' | carpetaId
  const [items, setItems] = useState<NoticiaItem[] | null>(null);
  const [quitar, setQuitar] = useState<NoticiaItem | null>(null);

  const cargarCarpetas = () => api.carpetas().then((r) => { setCarpetas(r.carpetas); setTotal(r.total); }).catch(() => {});
  useEffect(() => { cargarCarpetas(); }, []);
  useEffect(() => {
    setItems(null);
    api.guardadas(sel === 'todas' ? undefined : sel).then(setItems).catch(() => setItems([]));
  }, [sel]);

  const confirmarQuitar = async () => {
    if (!quitar) return;
    const id = quitar.id;
    setItems((prev) => prev?.filter((x) => x.id !== id) ?? null);
    try { await api.quitarNoticia(id); await cargarCarpetas(); } catch { /* noop */ }
  };

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-graphite-950">
      <div className="mx-auto max-w-2xl px-5 py-6">
        <div className="mb-5 flex items-center gap-3">
          <button onClick={onClose} className="text-ink-muted hover:text-ink"><ArrowLeft size={20} /></button>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Guardadas</h1>
        </div>

        <div className="mb-5 flex flex-wrap gap-2">
          <Chip activo={sel === 'todas'} onClick={() => setSel('todas')}>Todas · {total}</Chip>
          {carpetas.map((c) => (
            <Chip key={c.id} activo={sel === c.id} onClick={() => setSel(c.id)}>{c.nombre} · {c.cuenta}</Chip>
          ))}
        </div>

        {items === null ? (
          <p className="py-10 text-center text-sm text-ink-faint">Cargando…</p>
        ) : items.length === 0 ? (
          <div className="grid min-h-[40vh] place-items-center text-center">
            <div className="max-w-xs">
              <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-steel-800 text-ink-muted">
                <Bookmark size={22} />
              </div>
              <p className="text-sm text-ink-muted">No hay noticias guardadas {sel !== 'todas' ? 'en esta carpeta' : 'aún'}.</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((n) => (
              <article key={n.id} className="rounded-2xl border border-steel-800 bg-graphite-900 p-4">
                <div className="mb-2 flex items-center gap-2 text-xs">
                  {n.razonSocial ? (
                    <>
                      <IconoEmpresa nombre={n.razonSocial} sector={n.sector} size={24} />
                      <span className="font-medium text-ink">{n.razonSocial}</span>
                    </>
                  ) : (
                    <span className="font-medium text-ink">{n.fuente}</span>
                  )}
                  <span className="text-ink-faint">· {n.fecha}</span>
                </div>
                <p className="mb-3 text-sm leading-relaxed text-ink">{n.titulo}</p>
                <div className="flex items-center gap-3">
                  <a href={n.url} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-accent hover:underline">
                    <ExternalLink size={13} /> Ver documento oficial
                  </a>
                  <button onClick={() => setQuitar(n)}
                    className="ml-auto inline-flex items-center gap-1.5 text-xs text-ink-faint hover:text-down">
                    <Trash2 size={13} /> Quitar
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {quitar && (
        <ModalConfirmar
          titulo="Quitar de guardadas"
          mensaje="¿Seguro que no quieres guardar esta noticia?"
          onConfirmar={confirmarQuitar}
          onClose={() => setQuitar(null)}
        />
      )}
    </div>
  );
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick}
      className={'rounded-full border px-3 py-1 text-xs transition-colors ' + (activo ? 'border-accent bg-accent/10 text-accent' : 'border-steel-800 text-ink-muted hover:border-steel-700 hover:text-ink')}>
      {children}
    </button>
  );
}
