import { useEffect, useRef, useState } from 'react';
import { CalendarClock, GripVertical, ChevronUp, ChevronDown, Check, BarChart3 } from 'lucide-react';
import { api } from '../api';
import type { T2Data } from '../types';
import { IconoEmpresa } from './IconoEmpresa';
import { FichaOverlay } from './FichaOverlay';
import { ResultadosT2 } from './ResultadosT2';

const fmtFecha = (f: string) => { const [y, m, d] = f.split('-'); return `${d}-${m}-${y}`; };
const fmtCLP = (n: number | null) => (n == null ? '—' : '$' + Math.round(n).toLocaleString('es-CL'));

interface Item { empresaId: string; razonSocial: string; sector: string | null; cierreInicio: number | null; valor: string; unidad: '%' | '$'; direccion: 'sube' | 'baja' | 'mantiene'; }

export function EventoT2({ clave, onVerEmpresa }: { clave: string; onVerEmpresa?: (id: string) => void }) {
  const [data, setData] = useState<T2Data | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const drag = useRef<number | null>(null);
  const [fichaId, setFichaId] = useState<string | null>(null);
  const DRAFT = `zkb_t2_draft_${clave}`;

  useEffect(() => {
    api.eventoT2(clave).then((d) => {
      setData(d);
      // base desde el servidor (o predicción guardada)
      const prev = new Map((d.prediccion?.orden ?? []).map((o, i) => [o.empresaId, { ...o, i }]));
      let base: Item[] = d.empresas.map((e) => ({
        empresaId: e.empresaId, razonSocial: e.razonSocial, sector: e.sector, cierreInicio: e.cierreInicio,
        valor: prev.get(e.empresaId)?.valor != null ? String(prev.get(e.empresaId)!.valor) : '',
        unidad: (prev.get(e.empresaId)?.unidad as '%' | '$') ?? '%',
        direccion: (prev.get(e.empresaId)?.direccion as Item['direccion']) ?? 'sube',
      }));
      if (d.prediccion?.orden?.length) base.sort((a, b) => (prev.get(a.empresaId)?.i ?? 0) - (prev.get(b.empresaId)?.i ?? 0));
      // borrador local (aunque haya salido de la app): tiene prioridad si es editable
      if (d.editable) {
        try {
          const raw = localStorage.getItem(DRAFT);
          if (raw) {
            const draft = JSON.parse(raw) as { empresaId: string; valor: string; unidad: 'string'; direccion: string }[];
            const byId = new Map(base.map((b) => [b.empresaId, b]));
            const rebuilt = draft.map((dd) => byId.get(dd.empresaId) && { ...byId.get(dd.empresaId)!, valor: dd.valor, unidad: dd.unidad as '%' | '$', direccion: dd.direccion as Item['direccion'] }).filter(Boolean) as Item[];
            // completar con las que falten (por si el config cambió)
            for (const b of base) if (!rebuilt.find((r) => r.empresaId === b.empresaId)) rebuilt.push(b);
            if (rebuilt.length === base.length) base = rebuilt;
          }
        } catch { /* */ }
      }
      setItems(base);
    }).catch(() => setData(null));
  }, [clave]);

  // persistir borrador local en cada cambio
  useEffect(() => {
    if (!data?.editable || items.length === 0) return;
    try { localStorage.setItem(DRAFT, JSON.stringify(items.map((i) => ({ empresaId: i.empresaId, valor: i.valor, unidad: i.unidad, direccion: i.direccion })))); } catch { /* */ }
  }, [items, data]);

  const mover = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const arr = [...items]; [arr[i], arr[j]] = [arr[j], arr[i]]; setItems(arr); setGuardado(false);
  };
  const onDragOver = (e: React.DragEvent, i: number) => {
    e.preventDefault();
    if (drag.current === null || drag.current === i) return;
    const arr = [...items]; const [m] = arr.splice(drag.current, 1); arr.splice(i, 0, m); drag.current = i; setItems(arr); setGuardado(false);
  };
  const set = (i: number, patch: Partial<Item>) => { setItems(items.map((it, k) => (k === i ? { ...it, ...patch } : it))); setGuardado(false); };

  const guardar = async () => {
    setGuardando(true);
    try {
      await api.guardarT2(clave, items.map((it) => ({ empresaId: it.empresaId, unidad: it.unidad, valor: Number(it.valor) || 0, direccion: it.direccion })));
      setGuardado(true);
    } catch { /* */ } finally { setGuardando(false); }
  };

  if (!data) return <p className="py-10 text-center text-sm text-ink-faint">Cargando…</p>;
  const editable = data.editable;

  // ya finalizado (fecha de resultados alcanzada): mostrar resultados
  if (data.estado === 'finalizado') return <ResultadosT2 clave={clave} />;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between rounded-xl border border-steel-800 bg-graphite-900 px-4 py-2.5">
        <span className="flex items-center gap-1.5 text-xs text-ink-muted"><CalendarClock size={14} className="text-accent" /> Ventana</span>
        <span className="font-mono text-sm font-medium text-ink tnum">{fmtFecha(data.fechaInicio)} → {fmtFecha(data.fechaObjetivo)}</span>
      </div>

      {data.historia && <p className="mb-4 text-sm leading-relaxed text-ink-muted">{data.historia}</p>}

      <p className="mb-3 text-xs leading-relaxed text-ink-faint">
        Ordena de la que <b className="text-up">más sube</b> (arriba) a la que <b className="text-down">más baja</b> (abajo), y estima cuánto variará cada una respecto a su precio de inicio, al {fmtFecha(data.fechaObjetivo)}.
      </p>

      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={it.empresaId}
            draggable={editable}
            onDragStart={() => (drag.current = i)}
            onDragOver={(e) => onDragOver(e, i)}
            onDragEnd={() => (drag.current = null)}
            className="rounded-xl border border-steel-800 bg-graphite-900 p-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm text-ink-faint tnum">{i + 1}</span>
              {editable && <GripVertical size={16} className="cursor-grab text-ink-faint" />}
              <IconoEmpresa nombre={it.razonSocial} sector={it.sector} size={24} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm text-ink">{it.razonSocial}</div>
                <div className="text-[11px] text-ink-faint tnum">inicio {fmtCLP(it.cierreInicio)}</div>
              </div>
              {(
                <button onClick={() => setFichaId(it.empresaId)} title="Ver estadísticas" className="text-ink-faint hover:text-accent"><BarChart3 size={16} /></button>
              )}
              {editable && (
                <div className="flex flex-col">
                  <button onClick={() => mover(i, -1)} disabled={i === 0} className="text-ink-faint hover:text-ink disabled:opacity-30"><ChevronUp size={16} /></button>
                  <button onClick={() => mover(i, 1)} disabled={i === items.length - 1} className="text-ink-faint hover:text-ink disabled:opacity-30"><ChevronDown size={16} /></button>
                </div>
              )}
            </div>

            {data.conMagnitud && (
              <div className="mt-2 flex items-center gap-2 pl-6">
                <div className="flex overflow-hidden rounded-lg border border-steel-800">
                  {(['sube', 'mantiene', 'baja'] as const).map((d) => (
                    <button key={d} disabled={!editable} onClick={() => set(i, { direccion: d })}
                      className={'px-2 py-1 text-xs ' + (it.direccion === d
                        ? (d === 'sube' ? 'bg-up/20 text-up' : d === 'baja' ? 'bg-down/20 text-down' : 'bg-steel-700 text-ink')
                        : 'text-ink-faint hover:text-ink')}>
                      {d === 'sube' ? '▲' : d === 'baja' ? '▼' : '='}
                    </button>
                  ))}
                </div>
                <input value={it.valor} disabled={!editable || it.direccion === 'mantiene'} inputMode="decimal"
                  onChange={(e) => set(i, { valor: e.target.value.replace(/[^0-9.]/g, '') })}
                  placeholder="0" className="w-20 rounded-lg border border-steel-800 bg-graphite-950 px-2 py-1 text-sm text-ink tnum disabled:opacity-40" />
                <div className="flex overflow-hidden rounded-lg border border-steel-800">
                  {(['%', '$'] as const).map((u) => (
                    <button key={u} disabled={!editable || it.direccion === 'mantiene'} onClick={() => set(i, { unidad: u })}
                      className={'px-2 py-1 text-xs ' + (it.unidad === u ? 'bg-accent/15 text-accent' : 'text-ink-faint hover:text-ink') + (it.direccion === 'mantiene' ? ' opacity-40' : '')}>
                      {u}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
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
