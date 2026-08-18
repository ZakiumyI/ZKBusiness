import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Newspaper, FolderHeart, Building2, Globe } from 'lucide-react';
import { api } from '../api';
import type { NoticiaItem } from '../types';
import { IconoEmpresa } from './IconoEmpresa';
import { ModalGuardar } from './ModalGuardar';
import { ModalConfirmar } from './ModalConfirmar';
import { Guardadas } from './Guardadas';
import { NoticiasMercado } from './NoticiasMercado';
import { ModalNoticia } from './ModalNoticia';

const PAGE_SIZE = 20;

export function Noticias() {
  const [items, setItems] = useState<NoticiaItem[] | null>(null);
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<string>('todas'); // 'todas' | 'seguidas' | 'guardadas' | <sector>
  const [page, setPage] = useState(0);
  const [verGuardadas, setVerGuardadas] = useState(false);
  const [pestana, setPestana] = useState<'empresas' | 'mercado'>('empresas');
  const [abierta, setAbierta] = useState<NoticiaItem | null>(null);
  const [guardarId, setGuardarId] = useState<string | null>(null);
  const [quitar, setQuitar] = useState<NoticiaItem | null>(null);

  useEffect(() => {
    api.noticias().then(setItems).catch(() => setItems([]));
  }, []);
  useEffect(() => { setPage(0); }, [q, filtro]);

  const marcar = (id: string, guardada: boolean) =>
    setItems((prev) => prev?.map((x) => (x.id === id ? { ...x, guardada } : x)) ?? null);

  const alTocarGuardar = (n: NoticiaItem) => {
    if (n.guardada) setQuitar(n);        // pedir confirmación para quitar
    else setGuardarId(n.id);             // abrir modal de carpetas
  };

  const confirmarQuitar = async () => {
    if (!quitar) return;
    const id = quitar.id;
    marcar(id, false);
    try { await api.quitarNoticia(id); } catch { marcar(id, true); }
  };

  const sectores = useMemo(
    () => Array.from(new Set((items ?? []).map((n) => n.sector).filter(Boolean) as string[])).sort(),
    [items],
  );

  const filtradas = useMemo(() => {
    let xs = items ?? [];
    if (filtro === 'seguidas') xs = xs.filter((n) => n.seguida);
    else if (filtro === 'guardadas') xs = xs.filter((n) => n.guardada);
    else if (filtro !== 'todas') xs = xs.filter((n) => n.sector === filtro);
    if (q.trim()) {
      const t = q.toLowerCase();
      xs = xs.filter((n) => n.titulo.toLowerCase().includes(t) || n.razonSocial.toLowerCase().includes(t));
    }
    return xs;
  }, [items, filtro, q]);

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / PAGE_SIZE));
  const pagina = Math.min(page, totalPaginas - 1);
  const visibles = filtradas.slice(pagina * PAGE_SIZE, (pagina + 1) * PAGE_SIZE);

  if (items === null) return <p className="py-10 text-center text-sm text-ink-faint">Cargando…</p>;

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Noticias</h1>
        <button onClick={() => setVerGuardadas(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-steel-800 px-3 py-1.5 text-xs text-ink-muted hover:border-accent hover:text-accent">
          <FolderHeart size={14} /> Guardadas
        </button>
      </div>

      <div className="mb-4 flex gap-1 border-b border-steel-800">
        {([['empresas', 'Empresas', Building2], ['mercado', 'Mercado', Globe]] as [typeof pestana, string, typeof Building2][]).map(([p, label, Icon]) => (
          <button key={p} onClick={() => setPestana(p)}
            className={'flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm transition-colors ' + (pestana === p ? 'border-accent text-accent' : 'border-transparent text-ink-faint hover:text-ink')}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {pestana === 'mercado' ? <NoticiasMercado /> : (
      <>
      <p className="mb-4 text-sm text-ink-muted">Hechos esenciales · primero las que sigues</p>

      <input
        value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por materia o empresa"
        className="mb-3 w-full rounded-lg border border-steel-800 bg-graphite-900 px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none"
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <Chip activo={filtro === 'todas'} onClick={() => setFiltro('todas')}>Todas</Chip>
        <Chip activo={filtro === 'seguidas'} onClick={() => setFiltro('seguidas')}>Seguidas</Chip>
        {sectores.map((s) => (
          <Chip key={s} activo={filtro === s} onClick={() => setFiltro(s)}>{s}</Chip>
        ))}
      </div>

      {visibles.length === 0 ? (
        <div className="grid min-h-[40vh] place-items-center text-center">
          <div className="max-w-xs">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-steel-800 text-ink-muted">
              <Newspaper size={22} />
            </div>
            <p className="text-sm text-ink-muted">
              {items.length === 0
                ? 'Aún no hay hechos esenciales cargados. Corre el worker de la CMF para poblarlos.'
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
                    <IconoEmpresa nombre={n.razonSocial} sector={n.sector} size={26} />
                    <span className="font-medium text-ink">{n.razonSocial}</span>
                    {n.seguida && <span className="h-1.5 w-1.5 rounded-full bg-accent" title="La sigues" />}
                    {n.sector && <span className="text-ink-faint">· {n.sector}</span>}
                    <span className="text-ink-faint">· {n.fecha}</span>
                    <span className="ml-auto rounded border border-steel-700 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-ink-faint">
                      {n.fuente} · oficial
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-ink">{n.titulo}</p>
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
                className="rounded-lg border border-steel-800 px-3 py-1.5 text-sm text-ink-muted transition-colors hover:border-steel-700 hover:text-ink disabled:opacity-30">
                ← Anterior
              </button>
              <span className="font-mono text-xs text-ink-faint tnum">{pagina + 1} / {totalPaginas}</span>
              <button onClick={() => setPage((p) => Math.min(totalPaginas - 1, p + 1))} disabled={pagina >= totalPaginas - 1}
                className="rounded-lg border border-steel-800 px-3 py-1.5 text-sm text-ink-muted transition-colors hover:border-steel-700 hover:text-ink disabled:opacity-30">
                Siguiente →
              </button>
            </div>
          )}
        </>
      )}
      </>
      )}

      {guardarId && (
        <ModalGuardar
          noticiaId={guardarId}
          onGuardado={(_c) => marcar(guardarId, true)}
          onClose={() => setGuardarId(null)}
        />
      )}
      {quitar && (
        <ModalConfirmar
          titulo="Quitar de guardadas"
          mensaje="¿Seguro que no quieres guardar esta noticia?"
          onConfirmar={confirmarQuitar}
          onClose={() => setQuitar(null)}
        />
      )}
      {verGuardadas && <Guardadas onClose={() => setVerGuardadas(false)} />}
      {abierta && (
        <ModalNoticia
          noticia={{
            id: abierta.id, fuente: abierta.fuente, categoria: 'empresa', fecha: abierta.fecha,
            titulo: abierta.titulo, resumen: abierta.resumen ?? null, imagen: abierta.imagen ?? null,
            url: abierta.url, razonSocial: abierta.razonSocial, sector: abierta.sector,
          }}
          onClose={() => setAbierta(null)}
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
