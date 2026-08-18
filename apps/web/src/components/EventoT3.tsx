import { useEffect, useState } from 'react';
import { CalendarClock, ChevronDown, TrendingUp, TrendingDown, Check, BarChart3 } from 'lucide-react';
import { api } from '../api';
import type { T3Data } from '../types';
import { IconoEmpresa } from './IconoEmpresa';
import { FichaOverlay } from './FichaOverlay';
import { ResultadosT3 } from './ResultadosT3';

const fmtFecha = (f: string) => { const [y, m, d] = f.split('-'); return `${d}-${m}-${y}`; };
const fmtNum = (n: number | null) => {
  if (n == null) return '—';
  const a = Math.abs(n);
  if (a >= 1e12) return (n / 1e12).toFixed(1) + ' B';
  if (a >= 1e9) return (n / 1e9).toFixed(1) + ' mil M';
  if (a >= 1e6) return (n / 1e6).toFixed(1) + ' M';
  return Math.round(n).toLocaleString('es-CL');
};

type Pred = Record<string, Record<string, string>>;

export function EventoT3({ clave }: { clave: string }) {
  const [data, setData] = useState<T3Data | null>(null);
  const [pred, setPred] = useState<Pred>({});
  const [abierta, setAbierta] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [fichaId, setFichaId] = useState<string | null>(null);
  const DRAFT = `zkb_t3_draft_${clave}`;

  useEffect(() => {
    api.eventoT3(clave).then((d) => {
      setData(d);
      let base: Pred = (d.prediccion?.empresas as Pred) ?? {};
      if (d.editable) { try { const raw = localStorage.getItem(DRAFT); if (raw) base = JSON.parse(raw); } catch { /* */ } }
      setPred(base);
      if (d.empresas.length) setAbierta(d.empresas[0].empresaId);
    }).catch(() => setData(null));
  }, [clave]);

  useEffect(() => {
    if (!data?.editable) return;
    try { localStorage.setItem(DRAFT, JSON.stringify(pred)); } catch { /* */ }
  }, [pred, data]);

  const marcar = (empresaId: string, ind: string, dir: 'sube' | 'baja') => {
    setPred((p) => ({ ...p, [empresaId]: { ...(p[empresaId] ?? {}), [ind]: dir } }));
    setGuardado(false);
  };

  const guardar = async () => {
    setGuardando(true);
    try { await api.guardarT3(clave, pred); setGuardado(true); } catch { /* */ } finally { setGuardando(false); }
  };

  if (!data) return <p className="py-10 text-center text-sm text-ink-faint">Cargando…</p>;
  if (data.estado === 'finalizado') return <ResultadosT3 clave={clave} />;
  const editable = data.editable;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between rounded-xl border border-steel-800 bg-graphite-900 px-4 py-2.5">
        <span className="flex items-center gap-1.5 text-xs text-ink-muted"><CalendarClock size={14} className="text-accent" /> Estados salen el</span>
        <span className="font-mono text-sm font-medium text-ink tnum">{fmtFecha(data.fechaObjetivo)}</span>
      </div>

      {data.historia && <p className="mb-4 text-sm leading-relaxed text-ink-muted">{data.historia}</p>}
      <p className="mb-3 text-xs leading-relaxed text-ink-faint">Para cada empresa, predice si cada indicador <b className="text-up">subirá</b> o <b className="text-down">bajará</b> en los próximos estados contables.</p>

      <div className="space-y-2">
        {data.empresas.map((e) => {
          const exp = abierta === e.empresaId;
          const hechas = e.indicadores.filter((ind) => pred[e.empresaId]?.[ind.clave]).length;
          return (
            <div key={e.empresaId} className="overflow-hidden rounded-xl border border-steel-800 bg-graphite-900">
              <button onClick={() => setAbierta(exp ? null : e.empresaId)} className="flex w-full items-center gap-2 p-3 text-left">
                <IconoEmpresa nombre={e.razonSocial} sector={e.sector} size={26} />
                <span className="flex-1 truncate text-sm text-ink">{e.razonSocial}</span>
                <span className="text-[11px] text-ink-faint">{hechas}/{e.indicadores.length}</span>
                <ChevronDown size={16} className={'text-ink-faint transition-transform ' + (exp ? 'rotate-180' : '')} />
              </button>
              {exp && (
                <div className="border-t border-steel-800 p-3">
                  {e.indicadores.length === 0 && (
                    <p className="py-1 text-center text-xs text-ink-faint">Esta empresa no reporta los indicadores del evento.</p>
                  )}
                  {e.indicadores.map((ind) => {
                    const marca = pred[e.empresaId]?.[ind.clave];
                    return (
                      <div key={ind.clave} className="flex items-center gap-3 py-1.5">
                        <div className="min-w-0 flex-1">
                          <div className="text-sm text-ink">{ind.etiqueta}</div>
                          <div className="text-[11px] text-ink-faint tnum">actual {fmtNum(ind.valorActual)}</div>
                        </div>
                        <div className="flex gap-1.5">
                          <button disabled={!editable} onClick={() => marcar(e.empresaId, ind.clave, 'sube')}
                            className={'flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs ' + (marca === 'sube' ? 'border-up bg-up/20 text-up' : 'border-steel-800 text-ink-faint hover:text-ink')}>
                            <TrendingUp size={13} /> Sube
                          </button>
                          <button disabled={!editable} onClick={() => marcar(e.empresaId, ind.clave, 'baja')}
                            className={'flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs ' + (marca === 'baja' ? 'border-down bg-down/20 text-down' : 'border-steel-800 text-ink-faint hover:text-ink')}>
                            <TrendingDown size={13} /> Baja
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  <button onClick={() => setFichaId(e.empresaId)}
                    className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-steel-800 py-2 text-xs text-ink-muted hover:border-accent hover:text-accent">
                    <BarChart3 size={14} /> Ver todos los estados financieros
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {editable ? (
        <button onClick={guardar} disabled={guardando}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 text-sm font-medium text-graphite-950 hover:opacity-90 disabled:opacity-60">
          {guardado ? <><Check size={15} /> Predicción guardada</> : guardando ? 'Guardando…' : 'Guardar predicción'}
        </button>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed border-steel-700 py-3 text-center text-sm text-ink-faint">
          {data.estado === 'proximo' ? 'Aún no comienza.' : 'Participación cerrada. Resultados próximamente.'}
        </p>
      )}

      {fichaId && <FichaOverlay id={fichaId} onClose={() => setFichaId(null)} />}
    </div>
  );
}
