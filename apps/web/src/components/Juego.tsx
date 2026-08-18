import { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { api } from '../api';
import type { Cartera } from '../types';
import { fmtPeso, fmtPct } from '../format';
import { ModalOperar } from './ModalOperar';
import { SimuladorGraficas } from './SimuladorGraficas';

interface EmpresaNeg { id: string; razonSocial: string; cierre: number }

export function Juego({ evento }: { evento?: string } = {}) {
  const [cartera, setCartera] = useState<Cartera | null | undefined>(undefined);
  const [empresasNeg, setEmpresasNeg] = useState<EmpresaNeg[]>([]);
  const [modal, setModal] = useState<'comprar' | 'vender' | 'capital' | null>(null);
  const [infoSaldo, setInfoSaldo] = useState(false);
  const [posVender, setPosVender] = useState<Cartera['posiciones'][number] | null>(null);

  const cargar = () => api.cartera(evento).then(setCartera);

  useEffect(() => {
    cargar();
    api.resumen()
      .then((r) => setEmpresasNeg(
        r.filter((x) => x.cierre !== null).map((x) => ({ id: x.id, razonSocial: x.razonSocial, cierre: x.cierre as number })),
      ))
      .catch(() => setEmpresasNeg([]));
  }, []);

  if (cartera === undefined) return <p className="py-10 text-center text-sm text-ink-faint">Cargando…</p>;
  if (cartera === null) return <Onboarding onListo={cargar} />;

  const sube = cartera.ganancia >= 0;

  return (
    <div>
      <h1 className="mb-1 font-display text-2xl font-semibold tracking-tight">Simulador</h1>
      <p className="mb-5 text-sm text-ink-muted">Simulador · operas al último cierre</p>

      {/* hero: valor de mercado + saldo de liquidación */}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-steel-800 bg-graphite-900 p-4">
          <div className="text-xs text-ink-faint">Valor total (mercado)</div>
          <div className="font-mono text-2xl font-medium text-ink tnum">{fmtPeso(cartera.valorTotal)}</div>
          <div className={'mt-1 font-mono text-xs tnum ' + (sube ? 'text-up' : 'text-down')}>
            {sube ? '▲' : '▼'} {fmtPeso(Math.abs(cartera.ganancia))}
            {cartera.gananciaPct !== null && <> ({fmtPct(cartera.gananciaPct)})</>}
          </div>
        </div>
        <div className="rounded-2xl border border-accent/30 bg-accent/5 p-4">
          <div className="text-xs text-accent">Si vendes todo ahora</div>
          <div className="font-mono text-2xl font-medium text-ink tnum">{fmtPeso(cartera.valorLiquidacion)}</div>
          <div className="mt-1 text-[11px] text-ink-faint">tras el spread de venta</div>
        </div>
      </div>

      <button onClick={() => setInfoSaldo((v) => !v)}
        className="mb-3 flex items-center gap-1.5 text-xs text-ink-faint hover:text-ink-muted">
        <Info size={13} /> ¿Por qué son distintos?
      </button>
      {infoSaldo && (
        <div className="mb-4 rounded-xl border border-steel-800 bg-graphite-950 p-4 text-xs leading-relaxed text-ink-muted">
          <p className="mb-2">
            El <span className="text-ink">valor total</span> vale tus posiciones al precio de mercado, sin costos —el número en el papel—.
            El <span className="text-accent">saldo de liquidación</span> es lo que recibirías de verdad al vender, ya descontado el spread
            (en la bolsa vendes un poco más barato de lo que marca el precio).
          </p>
          <div className="flex items-center justify-between border-t border-steel-800 pt-2">
            <span>Costo de salir hoy</span>
            <span className="font-mono text-ink tnum">{fmtPeso(cartera.valorTotal - cartera.valorLiquidacion)}</span>
          </div>
        </div>
      )}

      <div className="mb-5 grid grid-cols-3 gap-3 rounded-2xl border border-steel-800 bg-graphite-900 p-4 text-sm">
        <Stat etiqueta="Efectivo" valor={fmtPeso(cartera.efectivo)} />
        <Stat etiqueta="Invertido" valor={fmtPeso(cartera.valorPosiciones)} />
        <Stat etiqueta="Aportado" valor={fmtPeso(cartera.aportado)} />
      </div>

      {cartera.dividendosRecibidos > 0 && (
        <div className="mb-5 flex items-center justify-between rounded-xl border border-steel-800 bg-graphite-900 px-4 py-2.5 text-sm">
          <span className="text-ink-muted">💵 Dividendos cobrados</span>
          <span className="font-mono text-up tnum">{fmtPeso(cartera.dividendosRecibidos)}</span>
        </div>
      )}

      <div className="mb-6 flex gap-2">
        <button onClick={() => setModal('comprar')} className="flex-1 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-graphite-950 hover:opacity-90">Comprar</button>
        {!evento && <button onClick={() => setModal('capital')} className="rounded-lg border border-steel-700 px-4 py-2.5 text-sm text-ink hover:border-accent hover:text-accent">Capital</button>}
      </div>

      <div className="mb-6">
        <SimuladorGraficas />
      </div>

      {/* posiciones */}
      <h2 className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-ink-faint">Mis posiciones</h2>
      {cartera.posiciones.length === 0 ? (
        <p className="rounded-xl border border-steel-800 bg-graphite-900 px-4 py-6 text-center text-sm text-ink-faint">
          Aún no tienes posiciones. Toca <span className="text-accent">Comprar</span> para empezar.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-steel-800">
          {cartera.posiciones.map((p, i) => {
            const gsube = (p.ganancia ?? 0) >= 0;
            return (
              <div key={p.empresaId} className={'flex items-center justify-between gap-3 bg-graphite-900 px-4 py-3 ' + (i > 0 ? 'border-t border-steel-800' : '')}>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-ink">{p.razonSocial}</div>
                  <div className="font-mono text-xs text-ink-faint tnum">
                    {p.cantidad} × {p.precioActual !== null ? fmtPeso(p.precioActual) : '—'}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="font-mono text-sm text-ink tnum">{fmtPeso(p.valor)}</div>
                    {p.gananciaPct !== null && (
                      <div className={'font-mono text-xs tnum ' + (gsube ? 'text-up' : 'text-down')}>
                        {gsube ? '▲' : '▼'} {fmtPct(p.gananciaPct)}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => { setPosVender(p); setModal('vender'); }}
                    className="rounded border border-steel-700 px-2.5 py-1 text-xs text-ink-muted hover:border-down hover:text-down"
                  >
                    Vender
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modal === 'comprar' && (
        <ModalOperar tipo="comprar" empresas={empresasNeg} efectivo={cartera.efectivo} onClose={() => setModal(null)} onDone={cargar} evento={evento} />
      )}
      {modal === 'vender' && posVender && posVender.precioActual !== null && (
        <ModalOperar
          tipo="vender"
          posicion={{ empresaId: posVender.empresaId, razonSocial: posVender.razonSocial, precioActual: posVender.precioActual, cantidad: posVender.cantidad }}
          onClose={() => setModal(null)}
          onDone={cargar}
          evento={evento}
        />
      )}
      {modal === 'capital' && <ModalCapital onClose={() => setModal(null)} onDone={cargar} evento={evento} />}
    </div>
  );
}

function Stat({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div>
      <div className="text-xs text-ink-faint">{etiqueta}</div>
      <div className="font-mono text-ink tnum">{valor}</div>
    </div>
  );
}

// --- onboarding ----------------------------------------------------------
function Onboarding({ onListo }: { onListo: () => void }) {
  const [modo, setModo] = useState<'inicial' | 'inicial_mensual'>('inicial');
  const [capital, setCapital] = useState('1000000');
  const [aporte, setAporte] = useState('100000');
  const [cargando, setCargando] = useState(false);

  const crear = async () => {
    setCargando(true);
    try {
      await api.crearCartera(modo, Number(capital), modo === 'inicial_mensual' ? Number(aporte) : undefined);
      onListo();
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-1 font-display text-2xl font-semibold tracking-tight">Empieza a jugar</h1>
      <p className="mb-6 text-sm text-ink-muted">Arma tu cartera de práctica. Sin plata real — puro entrenamiento.</p>

      <div className="mb-4 grid grid-cols-2 gap-2">
        <ModoBtn activo={modo === 'inicial'} onClick={() => setModo('inicial')} titulo="Capital fijo" detalle="Un monto de partida" />
        <ModoBtn activo={modo === 'inicial_mensual'} onClick={() => setModo('inicial_mensual')} titulo="Con aporte" detalle="Inicial + mensual" />
      </div>

      <label className="mb-3 block">
        <span className="mb-1 block text-xs text-ink-faint">Capital inicial</span>
        <input value={capital} onChange={(e) => setCapital(e.target.value.replace(/[^0-9]/g, ''))} inputMode="numeric"
          className="w-full rounded-lg border border-steel-800 bg-graphite-900 px-4 py-2.5 font-mono text-sm text-ink tnum focus:border-accent focus:outline-none" />
      </label>

      {modo === 'inicial_mensual' && (
        <label className="mb-3 block">
          <span className="mb-1 block text-xs text-ink-faint">Aporte mensual</span>
          <input value={aporte} onChange={(e) => setAporte(e.target.value.replace(/[^0-9]/g, ''))} inputMode="numeric"
            className="w-full rounded-lg border border-steel-800 bg-graphite-900 px-4 py-2.5 font-mono text-sm text-ink tnum focus:border-accent focus:outline-none" />
        </label>
      )}

      <button onClick={crear} disabled={cargando || !(Number(capital) > 0)}
        className="mt-2 w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-graphite-950 hover:opacity-90 disabled:opacity-40">
        {cargando ? '…' : 'Crear cartera'}
      </button>
    </div>
  );
}

function ModoBtn({ activo, onClick, titulo, detalle }: { activo: boolean; onClick: () => void; titulo: string; detalle: string }) {
  return (
    <button onClick={onClick}
      className={'rounded-xl border p-3 text-left transition-colors ' + (activo ? 'border-accent bg-accent/10' : 'border-steel-800 hover:border-steel-700')}>
      <div className={'text-sm font-medium ' + (activo ? 'text-accent' : 'text-ink')}>{titulo}</div>
      <div className="mt-0.5 text-xs text-ink-faint">{detalle}</div>
    </button>
  );
}

// --- ajustar capital -----------------------------------------------------
function ModalCapital({ onClose, onDone, evento }: { onClose: () => void; onDone: () => void; evento?: string }) {
  const [signo, setSigno] = useState<1 | -1>(1);
  const [monto, setMonto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const aplicar = async () => {
    setError(null);
    setCargando(true);
    try {
      await api.capital(signo * (Number(monto) || 0), evento);
      onDone();
      onClose();
    } catch {
      setError('No se pudo. ¿Retiras más que tu efectivo?');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl border border-steel-800 bg-graphite-900 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between">
          <h3 className="font-display text-lg font-semibold">Ajustar capital</h3>
          <button onClick={onClose} className="text-ink-faint hover:text-ink" aria-label="Cerrar">✕</button>
        </div>
        <div className="mb-4 grid grid-cols-2 gap-2">
          <button onClick={() => setSigno(1)} className={'rounded-lg border px-4 py-2 text-sm ' + (signo === 1 ? 'border-accent bg-accent/10 text-accent' : 'border-steel-800 text-ink-muted')}>Agregar</button>
          <button onClick={() => setSigno(-1)} className={'rounded-lg border px-4 py-2 text-sm ' + (signo === -1 ? 'border-down bg-down/10 text-down' : 'border-steel-800 text-ink-muted')}>Retirar</button>
        </div>
        <input value={monto} onChange={(e) => setMonto(e.target.value.replace(/[^0-9]/g, ''))} inputMode="numeric" placeholder="Monto"
          className="mb-4 w-full rounded-lg border border-steel-800 bg-graphite-950 px-3 py-2.5 font-mono text-sm text-ink tnum focus:border-accent focus:outline-none" />
        {error && <p className="mb-3 text-xs text-down">{error}</p>}
        <button onClick={aplicar} disabled={cargando || !(Number(monto) > 0)}
          className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-graphite-950 hover:opacity-90 disabled:opacity-40">
          {cargando ? '…' : signo === 1 ? 'Agregar capital' : 'Retirar capital'}
        </button>
      </div>
    </div>
  );
}
