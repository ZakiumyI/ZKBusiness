import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import type { Empresa } from '../types';
import { IconoEmpresa } from './IconoEmpresa';

export function ListaEmpresas({ onSelect }: { onSelect: (id: string) => void }) {
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [sectores, setSectores] = useState<string[]>([]);
  const [sector, setSector] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [cargando, setCargando] = useState(true);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 20;

  useEffect(() => {
    api.sectores().then(setSectores).catch(() => setSectores([]));
  }, []);

  useEffect(() => { setPage(0); }, [q, sector]);

  useEffect(() => {
    setCargando(true);
    api.empresas(sector ?? undefined)
      .then(setEmpresas)
      .catch(() => setEmpresas([]))
      .finally(() => setCargando(false));
  }, [sector]);

  const filtradas = useMemo(
    () => empresas.filter((e) => e.razonSocial.toLowerCase().includes(q.toLowerCase())),
    [empresas, q],
  );

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / PAGE_SIZE));
  const paginaActual = Math.min(page, totalPaginas - 1);
  const paginadas = filtradas.slice(paginaActual * PAGE_SIZE, (paginaActual + 1) * PAGE_SIZE);

  return (
    <div>
      <h1 className="mb-1 font-display text-2xl font-semibold tracking-tight">Empresas</h1>
      <p className="mb-5 text-sm text-ink-muted">
        Bolsa de Santiago · análisis fundamental sobre datos públicos de la CMF
      </p>

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar empresa"
        className="mb-4 w-full rounded-lg border border-steel-800 bg-graphite-900 px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none"
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <Chip activo={sector === null} onClick={() => setSector(null)}>Todos</Chip>
        {sectores.map((s) => (
          <Chip key={s} activo={sector === s} onClick={() => setSector(s)}>{s}</Chip>
        ))}
      </div>

      {cargando ? (
        <p className="py-10 text-center text-sm text-ink-faint">Cargando…</p>
      ) : filtradas.length === 0 ? (
        <p className="py-10 text-center text-sm text-ink-faint">Sin empresas para este filtro.</p>
      ) : (
        <>
          <ul className="divide-y divide-steel-800 overflow-hidden rounded-xl border border-steel-800">
            {paginadas.map((e) => (
              <li key={e.id}>
                <button
                  onClick={() => onSelect(e.id)}
                  className="flex w-full items-center justify-between gap-4 bg-graphite-900 px-4 py-3.5 text-left transition-colors hover:bg-graphite-850"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <IconoEmpresa nombre={e.razonSocial} sector={e.sector} size={34} />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-ink">{e.razonSocial}</div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-muted">
                        {e.sector && <span>{e.sector}</span>}
                        {e.tieneBloqueBancario && <Tag>banco</Tag>}
                        {e.presentacionResultado === 'naturaleza' && <Tag>por naturaleza</Tag>}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-ink-faint tnum">{e.rut}-{e.dv}</span>
                </button>
              </li>
            ))}
          </ul>

          {totalPaginas > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={paginaActual === 0}
                className="rounded-lg border border-steel-800 px-3 py-1.5 text-sm text-ink-muted transition-colors hover:border-steel-700 hover:text-ink disabled:opacity-30"
              >
                ← Anterior
              </button>
              <span className="font-mono text-xs text-ink-faint tnum">
                {paginaActual + 1} / {totalPaginas}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPaginas - 1, p + 1))}
                disabled={paginaActual >= totalPaginas - 1}
                className="rounded-lg border border-steel-800 px-3 py-1.5 text-sm text-ink-muted transition-colors hover:border-steel-700 hover:text-ink disabled:opacity-30"
              >
                Siguiente →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={
        'rounded-full border px-3 py-1 text-xs transition-colors ' +
        (activo
          ? 'border-accent bg-accent/10 text-accent'
          : 'border-steel-800 text-ink-muted hover:border-steel-700 hover:text-ink')
      }
    >
      {children}
    </button>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded border border-steel-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-ink-faint">
      {children}
    </span>
  );
}
