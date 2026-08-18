import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import type { Empresa } from '../types';

export function ModalElegirEmpresa({
  excluirId, onElegir, onClose,
}: {
  excluirId: string;
  onElegir: (id: string, razonSocial: string) => void;
  onClose: () => void;
}) {
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [q, setQ] = useState('');
  const [sector, setSector] = useState('');

  useEffect(() => {
    api.empresas().then(setEmpresas).catch(() => setEmpresas([]));
  }, []);

  const sectores = useMemo(
    () => Array.from(new Set(empresas.map((e) => e.sector).filter(Boolean) as string[])).sort(),
    [empresas],
  );

  const filtradas = useMemo(
    () => empresas.filter((e) =>
      e.id !== excluirId
      && e.razonSocial.toLowerCase().includes(q.toLowerCase())
      && (sector === '' || e.sector === sector)),
    [empresas, q, excluirId, sector],
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-5 pt-16" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl border border-steel-800 bg-graphite-900 p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold">Comparar con…</h3>
          <button onClick={onClose} className="text-ink-faint hover:text-ink" aria-label="Cerrar">✕</button>
        </div>
        <input
          value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar empresa" autoFocus
          className="mb-2 w-full rounded-lg border border-steel-800 bg-graphite-950 px-3 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none"
        />
        <select
          value={sector} onChange={(e) => setSector(e.target.value)}
          className="mb-3 w-full rounded-lg border border-steel-800 bg-graphite-950 px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
        >
          <option value="">Todos los rubros</option>
          {sectores.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <div className="max-h-72 overflow-y-auto rounded-lg border border-steel-800">
          {filtradas.map((e, i) => (
            <button
              key={e.id}
              onClick={() => onElegir(e.id, e.razonSocial)}
              className={'flex w-full items-center justify-between gap-3 bg-graphite-900 px-3 py-2.5 text-left transition-colors hover:bg-graphite-850 ' + (i > 0 ? 'border-t border-steel-800' : '')}
            >
              <span className="truncate text-sm text-ink">{e.razonSocial}</span>
              {e.sector && <span className="shrink-0 text-xs text-ink-faint">{e.sector}</span>}
            </button>
          ))}
          {filtradas.length === 0 && <p className="px-3 py-6 text-center text-sm text-ink-faint">Sin resultados.</p>}
        </div>
      </div>
    </div>
  );
}
