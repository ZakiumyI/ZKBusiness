import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import type { EmpresaDetalle, AnalisisResp, PrecioPunto, IndicadorMeta, SerieItem } from '../types';
import { GraficoComparado } from './GraficoComparado';
import { GraficoIndicadorComparado } from './GraficoIndicadorComparado';
import { IconoEmpresa } from './IconoEmpresa';
import { IndicadoresComparados } from './IndicadoresComparados';
import { ModalFormula } from './ModalFormula';

interface Lado {
  emp: EmpresaDetalle;
  analisis: AnalisisResp | null;
  serie: PrecioPunto[];
}

async function cargarLado(id: string): Promise<Lado> {
  const emp = await api.empresa(id);
  const rep = emp.reportes[0];
  const analisis = rep ? await api.indicadores(rep.id).catch(() => null) : null;
  const desde = new Date();
  desde.setFullYear(desde.getFullYear() - 1);
  const serie = await api.precios(id, desde.toISOString().slice(0, 10)).catch(() => []);
  return { emp, analisis, serie };
}

export function Comparar({
  idA, idB, metaMap, onClose,
}: {
  idA: string;
  idB: string;
  metaMap: Map<string, IndicadorMeta>;
  onClose: () => void;
}) {
  const [a, setA] = useState<Lado | null>(null);
  const [b, setB] = useState<Lado | null>(null);
  const [modal, setModal] = useState<IndicadorMeta | null>(null);
  const [graficoClave, setGraficoClave] = useState<'precio' | string>('precio');
  const [serieA, setSerieA] = useState<SerieItem[] | null>(null);
  const [serieB, setSerieB] = useState<SerieItem[] | null>(null);

  useEffect(() => {
    setA(null); setB(null);
    setGraficoClave('precio'); setSerieA(null); setSerieB(null);
    cargarLado(idA).then(setA);
    cargarLado(idB).then(setB);
  }, [idA, idB]);

  const elegirGrafico = (clave: string) => {
    setGraficoClave(clave);
    if (clave !== 'precio' && serieA === null) {
      api.serie(idA).then(setSerieA).catch(() => setSerieA([]));
      api.serie(idB).then(setSerieB).catch(() => setSerieB([]));
    }
  };

  // opciones de indicador: unión de los disponibles en ambas empresas
  const indicadores = useMemo(() => {
    const set = new Set<string>();
    for (const lado of [a, b]) {
      if (lado?.analisis) Object.keys(lado.analisis.indicadores).forEach((k) => set.add(k));
    }
    return [...set];
  }, [a, b]);

  // puntos combinados del indicador elegido
  const puntosInd = useMemo(() => {
    if (graficoClave === 'precio' || !serieA || !serieB) return [];
    const mapa = new Map<string, { label: string; a?: number; b?: number }>();
    const meter = (serie: SerieItem[], lado: 'a' | 'b') => {
      for (const s of serie) {
        const v = s.indicadores[graficoClave];
        if (v === undefined) continue;
        const label = `${String(s.anio).slice(2)}Q${s.trimestre}`;
        const o = mapa.get(label) ?? { label };
        o[lado] = v;
        mapa.set(label, o);
      }
    };
    meter(serieA, 'a'); meter(serieB, 'b');
    return [...mapa.values()].sort((x, y) => x.label.localeCompare(y.label));
  }, [graficoClave, serieA, serieB]);

  if (!a || !b) return <p className="py-10 text-center text-sm text-ink-faint">Cargando comparación…</p>;

  return (
    <div>
      <button onClick={onClose} className="mb-4 text-sm text-ink-muted hover:text-ink">← Volver a la ficha</button>

      <div className="mb-5 flex items-center gap-3">
        <div className="flex flex-1 items-center gap-2">
          <IconoEmpresa nombre={a.emp.razonSocial} sector={a.emp.sector} size={32} />
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-accent">{a.emp.razonSocial}</div>
            {a.emp.sector && <div className="text-xs text-ink-faint">{a.emp.sector}</div>}
          </div>
        </div>
        <span className="text-xs text-ink-faint">vs</span>
        <div className="flex flex-1 items-center justify-end gap-2">
          <div className="min-w-0 text-right">
            <div className="truncate text-sm font-medium" style={{ color: '#E0A458' }}>{b.emp.razonSocial}</div>
            {b.emp.sector && <div className="text-xs text-ink-faint">{b.emp.sector}</div>}
          </div>
          <IconoEmpresa nombre={b.emp.razonSocial} sector={b.emp.sector} size={32} />
        </div>
      </div>

      <div className="mb-3">
        <select
          value={graficoClave}
          onChange={(e) => elegirGrafico(e.target.value)}
          className="rounded-lg border border-steel-800 bg-graphite-900 px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        >
          <option value="precio">Precio / rendimiento</option>
          {indicadores.map((c) => (
            <option key={c} value={c}>{metaMap.get(c)?.nombre ?? c}</option>
          ))}
        </select>
      </div>

      <div className="mb-8">
        {graficoClave === 'precio' ? (
          <GraficoComparado serieA={a.serie} serieB={b.serie} nombreA={a.emp.razonSocial} nombreB={b.emp.razonSocial} />
        ) : (
          <GraficoIndicadorComparado puntos={puntosInd} clave={graficoClave} nombreA={a.emp.razonSocial} nombreB={b.emp.razonSocial} />
        )}
      </div>

      {a.analisis && b.analisis ? (
        <>
          <h2 className="mb-3 font-display text-lg font-semibold">Indicadores</h2>
          <IndicadoresComparados
            analisisA={a.analisis} analisisB={b.analisis} metaMap={metaMap}
            nombreA={a.emp.razonSocial} nombreB={b.emp.razonSocial} onInfo={setModal}
          />
        </>
      ) : (
        <p className="text-sm text-ink-faint">Una de las empresas no tiene estados financieros cargados para comparar.</p>
      )}

      {modal && <ModalFormula meta={modal} onClose={() => setModal(null)} />}
    </div>
  );
}
