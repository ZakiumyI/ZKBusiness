import { useEffect, useState } from 'react';
import { FichaBanco } from './FichaBanco';
import { api } from '../api';
import type { EmpresaDetalle, PrecioUltimo, PrecioPunto, AnalisisResp, IndicadorMeta, SerieItem, DividendosResp } from '../types';
import { fmtPeso, fmtPct } from '../format';
import { GraficoPrecios } from './GraficoPrecios';
import { GraficoIndicador } from './GraficoIndicador';
import { IconoEmpresa } from './IconoEmpresa';
import { IndicadoresPorFamilia } from './IndicadoresPorFamilia';
import { ModalFormula } from './ModalFormula';
import { ModalElegirEmpresa } from './ModalElegirEmpresa';
import { Comparar } from './Comparar';

export function FichaEmpresa({
  id, metaMap, onBack,
}: {
  id: string;
  metaMap: Map<string, IndicadorMeta>;
  onBack: () => void;
}) {
  const [emp, setEmp] = useState<EmpresaDetalle | null>(null);
  const [ultimo, setUltimo] = useState<PrecioUltimo | null>(null);
  const [serie, setSerie] = useState<PrecioPunto[]>([]);
  const [analisis, setAnalisis] = useState<AnalisisResp | null>(null);
  const [dividendos, setDividendos] = useState<DividendosResp | null>(null);
  const [divAbierto, setDivAbierto] = useState(false);
  const [modal, setModal] = useState<IndicadorMeta | null>(null);
  const [sigue, setSigue] = useState(false);
  const [rubrosSeguidos, setRubrosSeguidos] = useState<string[]>([]);
  const [pickerAbierto, setPickerAbierto] = useState(false);
  const [comparaId, setComparaId] = useState<string | null>(null);
  const [graficoClave, setGraficoClave] = useState<'precio' | string>('precio');
  const [serieInd, setSerieInd] = useState<SerieItem[] | null>(null);

  useEffect(() => {
    setEmp(null); setUltimo(null); setSerie([]); setAnalisis(null); setComparaId(null);
    setGraficoClave('precio'); setSerieInd(null); setDividendos(null);
    api.empresa(id).then((e) => {
      setEmp(e);
      const rep = e.reportes[0];
      if (rep) api.indicadores(rep.id).then(setAnalisis).catch(() => setAnalisis(null));
    });
    api.precioUltimo(id).then(setUltimo).catch(() => setUltimo(null));
    api.dividendos(id).then(setDividendos).catch(() => setDividendos(null));
    const desde = new Date();
    desde.setFullYear(desde.getFullYear() - 1);
    api.precios(id, desde.toISOString().slice(0, 10)).then(setSerie).catch(() => setSerie([]));
    api.seguidas().then((s) => {
      setSigue(s.empresas.some((e) => e.id === id));
      setRubrosSeguidos(s.rubros);
    }).catch(() => { setSigue(false); setRubrosSeguidos([]); });
  }, [id]);

  const toggleSeguir = async () => {
    try {
      if (sigue) { await api.dejarEmpresa(id); setSigue(false); }
      else { await api.seguirEmpresa(id); setSigue(true); }
    } catch { /* noop */ }
  };

  const sigueRubro = emp?.sector ? rubrosSeguidos.includes(emp.sector) : false;
  const toggleRubro = async () => {
    if (!emp?.sector) return;
    const sector = emp.sector;
    try {
      if (sigueRubro) {
        await api.dejarRubro(sector);
        setRubrosSeguidos((r) => r.filter((x) => x !== sector));
      } else {
        await api.seguirRubro(sector);
        setRubrosSeguidos((r) => [...r, sector]);
      }
    } catch { /* noop */ }
  };

  const elegirGrafico = (clave: string) => {
    setGraficoClave(clave);
    if (clave !== 'precio' && serieInd === null) {
      api.serie(id).then(setSerieInd).catch(() => setSerieInd([]));
    }
  };

  const puntosInd = graficoClave !== 'precio' && serieInd
    ? serieInd
        .filter((s) => s.indicadores[graficoClave] !== undefined)
        .map((s) => ({ label: `${String(s.anio).slice(2)}Q${s.trimestre}`, valor: s.indicadores[graficoClave] }))
    : [];

  if (!emp) return <p className="py-10 text-center text-sm text-ink-faint">Cargando…</p>;

  if (comparaId) {
    return <Comparar idA={id} idB={comparaId} metaMap={metaMap} onClose={() => setComparaId(null)} />;
  }

  const sube = (ultimo?.variacion ?? 0) >= 0;

  return (
    <div>
      <button onClick={onBack} className="mb-4 text-sm text-ink-muted hover:text-ink">← Empresas</button>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <IconoEmpresa nombre={emp.razonSocial} sector={emp.sector} size={44} />
            <div>
              <h1 className="font-display text-2xl font-semibold tracking-tight">{emp.razonSocial}</h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                {emp.sector && <span className="rounded border border-steel-800 px-2 py-0.5">{emp.sector}</span>}
                {emp.tieneBloqueBancario && <span className="rounded border border-steel-800 px-2 py-0.5">conglomerado con banco</span>}
                {emp.presentacionResultado === 'naturaleza' && <span className="rounded border border-steel-800 px-2 py-0.5">resultado por naturaleza</span>}
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={toggleSeguir}
              className={
                'rounded-lg border px-3 py-1.5 text-xs transition-colors ' +
                (sigue
                  ? 'border-accent bg-accent/10 text-accent'
                  : 'border-steel-700 text-ink hover:border-accent hover:text-accent')
              }
            >
              {sigue ? 'Siguiendo' : 'Seguir'}
            </button>
            {emp.sector && (
              <button
                onClick={toggleRubro}
                className={
                  'rounded-lg border px-3 py-1.5 text-xs transition-colors ' +
                  (sigueRubro
                    ? 'border-accent bg-accent/10 text-accent'
                    : 'border-steel-700 text-ink-muted hover:border-accent hover:text-accent')
                }
                title={`Seguir el rubro ${emp.sector}`}
              >
                {sigueRubro ? `Siguiendo ${emp.sector}` : `Seguir rubro ${emp.sector}`}
              </button>
            )}
          </div>
        </div>

        {ultimo && (
          <div className="text-right">
            <div className="font-mono text-2xl font-medium text-ink tnum">{fmtPeso(ultimo.cierre)}</div>
            {ultimo.variacionPct !== null && (
              <div className={'font-mono text-sm tnum ' + (sube ? 'text-up' : 'text-down')}>
                {sube ? '▲' : '▼'} {fmtPct(ultimo.variacionPct)}
              </div>
            )}
            <div className="mt-0.5 text-[11px] text-ink-faint">cierre {ultimo.fecha}</div>
          </div>
        )}
      </div>

      <div className="mb-3">
        <select
          value={graficoClave}
          onChange={(e) => elegirGrafico(e.target.value)}
          className="rounded-lg border border-steel-800 bg-graphite-900 px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        >
          <option value="precio">Precio (acción)</option>
          {analisis && Object.keys(analisis.indicadores).map((c) => (
            <option key={c} value={c}>{metaMap.get(c)?.nombre ?? c}</option>
          ))}
        </select>
      </div>
      <div className="mb-6">
        {graficoClave === 'precio'
          ? <GraficoPrecios serie={serie} />
          : <GraficoIndicador puntos={puntosInd} clave={graficoClave} />}
      </div>

      <button
        onClick={() => setPickerAbierto(true)}
        className="mb-8 w-full rounded-lg border border-steel-700 py-2.5 text-sm text-ink transition-colors hover:border-accent hover:text-accent"
      >
        Comparar con otra empresa
      </button>

      {dividendos && dividendos.dividendos.length > 0 && (
        <div className="mb-8">
          <button
            onClick={() => setDivAbierto((v) => !v)}
            className="flex w-full items-center justify-between rounded-xl border border-steel-800 bg-graphite-900 px-4 py-3 text-sm hover:border-steel-700"
          >
            <span className="flex items-center gap-2">
              <span className="font-medium text-ink">Dividendos</span>
              {dividendos.yieldTtm !== null && (
                <span className="text-xs text-ink-muted">yield <span className="font-mono text-up tnum">{fmtPct(dividendos.yieldTtm)}</span></span>
              )}
              <span className="text-xs text-ink-faint">· último {dividendos.dividendos[0].fecha}</span>
            </span>
            <span className="text-ink-faint">{divAbierto ? '−' : '+'}</span>
          </button>
          {divAbierto && (
            <div className="mt-2 overflow-hidden rounded-xl border border-steel-800">
              {dividendos.dividendos.slice(0, 8).map((d, i) => (
                <div key={d.fecha} className={'flex items-center justify-between px-4 py-2 text-sm ' + (i > 0 ? 'border-t border-steel-800' : '')}>
                  <span className="text-ink-muted">{d.fecha}</span>
                  <span className="font-mono text-ink tnum">{fmtPeso(d.monto)} / acción</span>
                </div>
              ))}
              {dividendos.montoTtm > 0 && (
                <div className="border-t border-steel-800 px-4 py-2 text-[11px] text-ink-faint">
                  {fmtPeso(dividendos.montoTtm)} por acción en 12 meses · Yahoo
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {emp.esBanco ? (
        <FichaBanco empresaId={emp.id} />
      ) : analisis ? (
        <>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-lg font-semibold">Indicadores</h2>
            <span className="text-xs text-ink-faint">
              cierre {analisis.periodo.fechaCierre} · {analisis.periodo.periodicidad}
            </span>
          </div>
          <IndicadoresPorFamilia analisis={analisis} metaMap={metaMap} onInfo={setModal} />
        </>
      ) : (
        <p className="text-sm text-ink-faint">Sin estados financieros cargados para esta empresa.</p>
      )}

      {modal && <ModalFormula meta={modal} onClose={() => setModal(null)} />}
      {pickerAbierto && (
        <ModalElegirEmpresa
          excluirId={id}
          onElegir={(otroId) => { setComparaId(otroId); setPickerAbierto(false); }}
          onClose={() => setPickerAbierto(false)}
        />
      )}
    </div>
  );
}
