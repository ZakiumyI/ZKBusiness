import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Globe, Flag, Newspaper } from 'lucide-react';
import { api } from '../api';
import type { MacroNoticia } from '../types';
import { ModalGuardar } from './ModalGuardar';
import { ModalConfirmar } from './ModalConfirmar';
import { ModalNoticia } from './ModalNoticia';

const PAGE_SIZE = 20;

export function NoticiasMercado() {
  const [items, setItems] = useState<MacroNoticia[] | null>(null);
  const [cat, setCat] = useState<'todas' | 'nacional' | 'internacional'>('todas');
  const [page, setPage] = useState(0);
  const [guardarId, setGuardarId] = useState<string | null>(null);
  const [quitar, setQuitar] = useState<MacroNoticia | null>(null);
  const [abierta, setAbierta] = useState<MacroNoticia | null>(null);

  useEffect(() => { api.noticiasMacro().then(setItems).catch(() => setItems([])); }, []);
  useEffect(() => { setPage(0); }, [cat]);

  const marcar = (id: string, guardada: boolean) =>
    setItems((prev) => prev?.map((x) => (x.id === id ? { ...x, guardada } : x)) ?? null);

  const alTocarGuardar = (n: MacroNoticia) => {
    if (n.guardada) setQuitar(n);
    else setGuardarId(n.id);
  };
  const confirmarQuitar = async () => {
    if (!quitar) return;
    const id = quitar.id; marcar(id, false);
    try { await api.quitarNoticia(id); } catch { marcar(id, true); }
  };

  const filtradas = useMemo(() => {
    const xs = items ?? [];
    if (cat !== 'todas') return xs.filter((n) => n.categoria === cat);
    // en "Todas": intercalar nacional e internacional (cada lista ya viene por fecha)
    const nac = xs.filter((n) => n.categoria === 'nacional');
    const intl = xs.filter((n) => n.categoria !== 'nacional');
    const out: MacroNoticia[] = [];
    const max = Math.max(nac.length, intl.length);
    for (let k = 0; k < max; k++) {
      if (k < nac.length) out.push(nac[k]);
      if (k < intl.length) out.push(intl[k]);
    }
    return out;
  }, [items, cat]);
  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / PAGE_SIZE));
  const pagina = Math.min(page, totalPaginas - 1);
  const visibles = filtradas.slice(pagina * PAGE_SIZE, (pagina + 1) * PAGE_SIZE);

  if (items === null) return <p className="py-10 text-center text-sm text-ink-faint">Cargando…</p>;

  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-2">
        <Chip activo={cat === 'todas'} onClick={() => setCat('todas')}>Todas</Chip>
        <Chip activo={cat === 'nacional'} onClick={() => setCat('nacional')}><Flag size={12} /> Nacional</Chip>
        <Chip activo={cat === 'internacional'} onClick={() => setCat('internacional')}><Globe size={12} /> Internacional</Chip>
      </div>

      {visibles.length === 0 ? (
        <div className="grid min-h-[40vh] place-items-center text-center">
          <div className="max-w-xs">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-steel-800 text-ink-muted">
              <Newspaper size={22} />
            </div>
            <p className="text-sm text-ink-muted">
              {items.length === 0
                ? 'Aún no hay noticias de mercado. Corre el worker de RSS para poblarlas.'
                : 'Nada para este filtro.'}
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {visibles.map((n) => (
              <article key={n.id} className="rounded-2xl border border-steel-800 bg-graphite-900 p-4">
                <button onClick={() => setAbierta(n)} className="block w-full text-left">
                  <div className="mb-2 flex items-center gap-2 text-xs">
                    <span className="font-medium text-ink">{n.fuente}</span>
                    <span className={'rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wide ' + (n.categoria === 'internacional' ? 'bg-accent/10 text-accent' : 'bg-steel-800 text-ink-muted')}>
                      {n.categoria}
                    </span>
                    <span className="ml-auto text-ink-faint">{n.fecha}</span>
                  </div>
                  <p className="mb-1 text-sm font-medium leading-snug text-ink">{n.titulo}</p>
                  {n.resumen && <p className="line-clamp-2 text-xs leading-relaxed text-ink-muted">{n.resumen}</p>}
                </button>
                <div className="mt-3 flex items-center gap-3">
                  <button onClick={() => setAbierta(n)} className="text-xs text-accent hover:underline">Ver más</button>
                  <button onClick={() => alTocarGuardar(n)}
                    className={'ml-auto inline-flex items-center gap-1.5 text-xs transition-colors ' + (n.guardada ? 'text-accent' : 'text-ink-faint hover:text-ink')}>
                    <Bookmark size={14} fill={n.guardada ? 'currentColor' : 'none'} />
                    {n.guardada ? 'Guardada' : 'Guardar'}
                  </button>
                </div>
              </article>
            ))}
          </div>

          {totalPaginas > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={pagina === 0}
                className="rounded-lg border border-steel-800 px-3 py-1.5 text-sm text-ink-muted hover:border-steel-700 hover:text-ink disabled:opacity-30">← Anterior</button>
              <span className="font-mono text-xs text-ink-faint tnum">{pagina + 1} / {totalPaginas}</span>
              <button onClick={() => setPage((p) => Math.min(totalPaginas - 1, p + 1))} disabled={pagina >= totalPaginas - 1}
                className="rounded-lg border border-steel-800 px-3 py-1.5 text-sm text-ink-muted hover:border-steel-700 hover:text-ink disabled:opacity-30">Siguiente →</button>
            </div>
          )}
        </>
      )}

      {guardarId && (
        <ModalGuardar noticiaId={guardarId} onGuardado={() => marcar(guardarId, true)} onClose={() => setGuardarId(null)} />
      )}
      {quitar && (
        <ModalConfirmar titulo="Quitar de guardadas" mensaje="¿Seguro que no quieres guardar esta noticia?"
          onConfirmar={confirmarQuitar} onClose={() => setQuitar(null)} />
      )}
      {abierta && <ModalNoticia noticia={abierta} onClose={() => setAbierta(null)} />}
    </div>
  );
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick}
      className={'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs transition-colors ' + (activo ? 'border-accent bg-accent/10 text-accent' : 'border-steel-800 text-ink-muted hover:border-steel-700 hover:text-ink')}>
      {children}
    </button>
  );
}
