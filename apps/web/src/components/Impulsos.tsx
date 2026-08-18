import { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown, Coins, X, PartyPopper, Trophy, Gift } from 'lucide-react';
import { api } from '../api';
import type { ImpulsoEstado } from '../types';
import { IconoEmpresa } from './IconoEmpresa';
import { GraficoImpulsos } from './GraficoImpulsos';

const fmtCLP = (n: number) => '$' + Math.round(n).toLocaleString('es-CL');
const fmtI = (n: number) => Math.round(n).toLocaleString('es-CL');
const VISTO = 'zkb_impulso_visto';

export function Impulsos() {
  const [est, setEst] = useState<ImpulsoEstado | null>(null);
  const [monto, setMonto] = useState(100);
  const [enviando, setEnviando] = useState(false);
  const [modal, setModal] = useState<ImpulsoEstado['ultimo'] | null>(null);
  const [bono, setBono] = useState(false);

  const cargar = () => api.impulsos().then((e) => {
    setEst(e);
    if (e.bonoSemanal) setBono(true);
    if (e.ultimo) {
      try { if (localStorage.getItem(VISTO) !== e.ultimo.fecha) setModal(e.ultimo); } catch { /* */ }
    }
  }).catch(() => setEst(null));
  useEffect(() => { cargar(); }, []);

  const cerrarModal = () => {
    try { if (modal) localStorage.setItem(VISTO, modal.fecha); } catch { /* */ }
    setModal(null);
  };

  const apostar = async (direccion: 'sube' | 'baja') => {
    if (enviando || monto <= 0 || monto > (est?.saldo ?? 0)) return;
    setEnviando(true);
    try { await api.apostarImpulso(direccion, monto); await cargar(); }
    catch { /* */ } finally { setEnviando(false); }
  };

  if (!est) return <p className="py-10 text-center text-sm text-ink-faint">Cargando…</p>;
  const r = est.ronda;
  const yaAposto = r?.miApuesta;
  const saldo = est.saldo;
  const chips = [50, 100, 250, 500].filter((v) => v <= saldo);

  return (
    <div className="mx-auto max-w-md">
      {/* modal del bono semanal */}
      {bono && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5" onClick={() => setBono(false)}>
          <div className="w-full max-w-xs rounded-2xl border border-accent/40 bg-graphite-900 p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full bg-accent/15 text-accent"><Gift size={30} /></div>
            <p className="text-xs uppercase tracking-wide text-ink-faint">Bono semanal</p>
            <h3 className="mt-1 font-display text-lg font-semibold text-ink">¡+10 IMPULSOS!</h3>
            <p className="mt-1 text-sm text-ink-muted">Tu recarga de cada lunes ya está en tu saldo.</p>
            <button onClick={() => setBono(false)} className="mt-4 w-full rounded-xl bg-accent py-2.5 text-sm font-medium text-graphite-950 hover:opacity-90">
              ¡Genial!
            </button>
          </div>
        </div>
      )}

      {/* modal de resultado de la apuesta anterior */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5" onClick={cerrarModal}>
          <div className="w-full max-w-xs rounded-2xl border border-steel-800 bg-graphite-900 p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <div className={'mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full ' + (modal.acierto ? 'bg-up/15 text-up' : modal.pago >= modal.monto ? 'bg-steel-800 text-ink-muted' : 'bg-down/15 text-down')}>
              {modal.acierto ? <PartyPopper size={30} /> : modal.pago >= modal.monto ? <span className="text-2xl">=</span> : <X size={30} />}
            </div>
            <p className="text-xs uppercase tracking-wide text-ink-faint">Resultado de ayer</p>
            <h3 className="mt-1 font-display text-lg font-semibold text-ink">{modal.razonSocial}</h3>
            <p className="mt-1 text-sm text-ink-muted">
              {modal.resultado === 'sube' ? 'Subió' : modal.resultado === 'baja' ? 'Bajó' : 'No cambió'} · tú dijiste {modal.direccion === 'sube' ? 'SUBE' : 'BAJA'}
            </p>
            <p className={'mt-3 font-mono text-2xl font-semibold tnum ' + (modal.acierto ? 'text-up' : modal.pago >= modal.monto ? 'text-ink' : 'text-down')}>
              {modal.acierto ? '+' + fmtI(modal.pago - modal.monto) : modal.pago >= modal.monto ? '±0' : '−' + fmtI(modal.monto)}
            </p>
            <p className="text-xs text-ink-faint">IMPULSOS</p>
            {(modal.expGanado > 0 || modal.habCambio !== 0) && (
              <div className="mt-3 flex justify-center gap-2 text-xs">
                {modal.expGanado > 0 && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-accent">+{modal.expGanado} Inversor</span>}
                {modal.habCambio !== 0 && <span className={'rounded-full px-2 py-0.5 ' + (modal.habCambio > 0 ? 'bg-up/15 text-up' : 'bg-down/15 text-down')}>{modal.habCambio > 0 ? '+' : ''}{modal.habCambio} Habilidad</span>}
              </div>
            )}
            <button onClick={cerrarModal} className="mt-4 w-full rounded-xl bg-accent py-2.5 text-sm font-medium text-graphite-950 hover:opacity-90">
              {modal.acierto ? '¡A por más!' : 'Seguir'}
            </button>
          </div>
        </div>
      )}

      {/* saldo actual + récord */}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-accent/25 bg-gradient-to-b from-accent/10 to-graphite-900 px-4 py-3">
          <span className="flex items-center gap-1.5 text-xs text-ink-muted"><Coins size={14} className="text-accent" /> Tus IMPULSOS</span>
          <div className="mt-0.5 font-mono text-2xl font-semibold text-ink tnum">{fmtI(saldo)}</div>
        </div>
        <div className="rounded-2xl border border-steel-800 bg-graphite-900 px-4 py-3">
          <span className="flex items-center gap-1.5 text-xs text-ink-faint"><Trophy size={14} /> Tu récord</span>
          <div className="mt-0.5 font-mono text-2xl font-semibold text-ink tnum">{fmtI(est.maximo)}</div>
        </div>
      </div>

      {!r || !r.empresa ? (
        <p className="py-10 text-center text-sm text-ink-faint">Hoy no hay ronda disponible.</p>
      ) : (
        <>
          {/* empresa del día en grande */}
          <div className="mb-5 flex flex-col items-center rounded-3xl border border-steel-800 bg-graphite-900 p-6 text-center">
            <IconoEmpresa nombre={r.empresa.razonSocial} sector={r.empresa.sector} size={72} />
            <h2 className="mt-3 font-display text-xl font-semibold text-ink">{r.empresa.razonSocial}</h2>
            {r.empresa.sector && <p className="text-sm text-ink-faint">{r.empresa.sector}</p>}
            <div className="mt-3 rounded-xl bg-graphite-950 px-4 py-2">
              <div className="text-[11px] text-ink-faint">Precio de referencia</div>
              <div className="font-mono text-lg text-ink tnum">{fmtCLP(r.precioRef)}</div>
            </div>
          </div>

          {yaAposto ? (
            <div className="rounded-2xl border border-accent/30 bg-accent/5 p-5 text-center">
              <p className="text-sm text-ink-muted">Tu apuesta de hoy</p>
              <p className={'mt-1 flex items-center justify-center gap-2 font-display text-lg font-semibold ' + (yaAposto.direccion === 'sube' ? 'text-up' : 'text-down')}>
                {yaAposto.direccion === 'sube' ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
                {yaAposto.direccion === 'sube' ? 'SUBE' : 'BAJA'} · {fmtI(yaAposto.monto)}
              </p>
              <p className="mt-2 text-xs text-ink-faint">El resultado sale mañana, cuando cierre el mercado.</p>
            </div>
          ) : (
            <>
              {/* monto: chips + personalizado */}
              <div className="mb-3">
                <div className="mb-1.5 text-xs text-ink-faint">¿Cuánto apuestas?</div>
                <div className="mb-2 flex gap-1.5">
                  {chips.map((v) => (
                    <button key={v} onClick={() => setMonto(v)}
                      className={'flex-1 rounded-lg border py-1.5 text-xs ' + (monto === v ? 'border-accent bg-accent/15 text-accent' : 'border-steel-800 text-ink-faint hover:text-ink')}>
                      {v}
                    </button>
                  ))}
                  <button onClick={() => setMonto(saldo)}
                    className={'flex-1 rounded-lg border py-1.5 text-xs ' + (monto === saldo ? 'border-accent bg-accent/15 text-accent' : 'border-steel-800 text-ink-faint hover:text-ink')}>
                    Todo
                  </button>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-steel-800 bg-graphite-950 px-3 py-2">
                  <Coins size={15} className="text-ink-faint" />
                  <input type="number" inputMode="numeric" value={monto === 0 ? '' : monto}
                    onChange={(e) => setMonto(Math.max(0, Math.min(saldo, Math.floor(Number(e.target.value) || 0))))}
                    placeholder="Monto personalizado"
                    className="w-full bg-transparent text-sm text-ink outline-none tnum" />
                  <span className="text-xs text-ink-faint">de {fmtI(saldo)}</span>
                </div>
              </div>

              {/* botones grandes */}
              <div className="grid grid-cols-2 gap-3">
                <button onClick={() => apostar('sube')} disabled={enviando || monto <= 0 || monto > saldo}
                  className="flex flex-col items-center gap-1 rounded-2xl bg-up/15 py-6 text-up transition-transform hover:bg-up/25 active:scale-95 disabled:opacity-40">
                  <TrendingUp size={32} />
                  <span className="font-display text-lg font-semibold">SUBE</span>
                </button>
                <button onClick={() => apostar('baja')} disabled={enviando || monto <= 0 || monto > saldo}
                  className="flex flex-col items-center gap-1 rounded-2xl bg-down/15 py-6 text-down transition-transform hover:bg-down/25 active:scale-95 disabled:opacity-40">
                  <TrendingDown size={32} />
                  <span className="font-display text-lg font-semibold">BAJA</span>
                </button>
              </div>
              <p className="mt-3 text-center text-[11px] text-ink-faint">Aciertas: +100% · Fallas: pierdes lo apostado · Sin cambio: recuperas</p>
            </>
          )}
        </>
      )}

      <div className="mt-5">
        <GraficoImpulsos saldoActual={saldo} />
      </div>
    </div>
  );
}
