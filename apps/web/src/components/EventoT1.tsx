import { useState } from 'react';
import { Sparkles, X, CalendarClock, Wallet, Trophy, Ban, AlertTriangle } from 'lucide-react';
import { api } from '../api';
import type { EventoResumen } from '../types';
import { Juego } from './Juego';
import { EventoVista } from './EventoVista';
import { ResultadosT1 } from './ResultadosT1';

const fmtFecha = (f: string) => { const [y, m, d] = f.split('-'); return `${d}-${m}-${y}`; };
const diasEntre = (a: string, b: string) =>
  Math.round((new Date(b + 'T00:00').getTime() - new Date(a + 'T00:00').getTime()) / 86400000);

export function EventoT1({ evento }: { evento: EventoResumen }) {
  const [participando, setParticipando] = useState(evento.participando);
  const [uniendo, setUniendo] = useState(false);

  const KEY = `zkb_evento_intro_${evento.clave}`;
  const [modal, setModal] = useState(() => { try { return localStorage.getItem(KEY) !== '1'; } catch { return true; } });
  const cerrarModal = () => { try { localStorage.setItem(KEY, '1'); } catch { /* */ } setModal(false); };

  const unirse = async () => {
    setUniendo(true);
    try { await api.unirseEvento(evento.clave); setParticipando(true); }
    catch { /* */ }
    finally { setUniendo(false); }
  };

  // banner de cierre: último día para operar, o ya cerrado esperando resultados
  const cierraHoy = evento.estado === 'en_curso' && evento.diasRestantes === 0;
  const cerrado = evento.estado === 'cerrado';

  let contenido: React.ReactNode;
  if (evento.estado === 'finalizado') contenido = <ResultadosT1 clave={evento.clave} />;
  else if (evento.estado !== 'en_curso') contenido = <EventoVista evento={evento} />;
  else if (!participando) contenido = <EventoVista evento={evento} onUnirse={unirse} uniendo={uniendo} />;
  else contenido = (
    <>
      <Juego evento={evento.clave} />
      {evento.historia && (
        <div className="mt-4 rounded-2xl border border-steel-800 bg-graphite-900 p-4">
          <div className="mb-1 flex items-center gap-1.5 text-xs uppercase tracking-wide text-ink-faint"><Sparkles size={13} /> Tu misión</div>
          <p className="text-sm leading-relaxed text-ink-muted">{evento.historia}</p>
        </div>
      )}
    </>
  );

  return (
    <>
      {modal && <ModalIntro evento={evento} onClose={cerrarModal} />}

      {/* fecha límite siempre visible mientras el evento está vigente */}
      {(evento.estado === 'en_curso' || evento.estado === 'proximo') && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-steel-800 bg-graphite-900 px-4 py-2.5">
          <span className="flex items-center gap-1.5 text-xs text-ink-muted">
            <CalendarClock size={14} className="text-accent" />
            {evento.estado === 'proximo' ? 'Comienza' : 'Cierra'} el {fmtFecha(evento.estado === 'proximo' ? evento.inicio : evento.cierre)}
          </span>
          <span className={'font-mono text-sm font-medium tnum ' + (evento.diasRestantes <= 1 ? 'text-down' : 'text-ink')}>
            {evento.diasRestantes === 0 ? 'Último día' : `${evento.diasRestantes} día${evento.diasRestantes === 1 ? '' : 's'}`}
          </span>
        </div>
      )}

      {(cierraHoy || cerrado) && (
        <div className={'mb-4 flex items-center gap-3 rounded-2xl border p-4 ' + (cerrado ? 'border-amber-400/40 bg-amber-400/10' : 'border-down/40 bg-down/10')}>
          <AlertTriangle size={22} className={cerrado ? 'text-amber-400' : 'text-down'} />
          <div>
            <div className={'font-display text-base font-semibold ' + (cerrado ? 'text-amber-400' : 'text-down')}>
              {cerrado ? 'Evento cerrado' : 'Hoy cierra el evento'}
            </div>
            <div className="text-xs text-ink-muted">
              {cerrado ? `Resultados el ${fmtFecha(evento.resultados)}.` : 'Última oportunidad para operar antes del cierre.'}
            </div>
          </div>
        </div>
      )}

      {contenido}
    </>
  );
}

function ModalIntro({ evento, onClose }: { evento: EventoResumen; onClose: () => void }) {
  const dias = diasEntre(evento.inicio, evento.cierre);
  const cfg = evento.config as { monto_inicial?: number; aporte_semanal?: number };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-5" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-accent/30 bg-graphite-900 p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-accent"><Sparkles size={14} /> {evento.tipoNombre}</span>
          <button onClick={onClose} className="text-ink-faint hover:text-ink"><X size={18} /></button>
        </div>
        <h2 className="mb-2 font-display text-lg font-semibold text-ink">{evento.nombre}</h2>

        {evento.historia && <p className="mb-4 text-sm leading-relaxed text-ink-muted">{evento.historia}</p>}

        <div className="mb-4 space-y-2.5">
          <div className="mb-1 text-xs uppercase tracking-wide text-ink-faint">Cómo funciona</div>
          <Regla icon={<CalendarClock size={16} />}>
            Dura <b className="text-ink">{dias} día{dias === 1 ? '' : 's'}</b>: del {fmtFecha(evento.inicio)} al {fmtFecha(evento.cierre)}. Al cierre ya no se puede operar.
          </Regla>
          <Regla icon={<Wallet size={16} />}>
            Es una <b className="text-ink">cartera aparte</b>: lo que hagas aquí <b className="text-ink">no afecta</b> tu cartera principal ni al revés.
          </Regla>
          <Regla icon={<Ban size={16} />}>
            No puedes añadir ni retirar capital. Parten todos con lo mismo{cfg.aporte_semanal ? ' y con un auspicio semanal igual para todos' : ''}.
          </Regla>
          <Regla icon={<Trophy size={16} />}>
            Al terminar se reparten <b className="text-ink">puntos según tus ganancias</b>: mientras más crezca tu capital, más INVERSOR y HABILIDAD ganas.
          </Regla>
        </div>

        <button onClick={onClose} className="w-full rounded-xl bg-accent py-2.5 text-sm font-medium text-graphite-950 hover:opacity-90">
          Entendido
        </button>
      </div>
    </div>
  );
}

function Regla({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 text-sm text-ink-muted">
      <span className="mt-0.5 shrink-0 text-accent">{icon}</span>
      <span className="leading-relaxed">{children}</span>
    </div>
  );
}
