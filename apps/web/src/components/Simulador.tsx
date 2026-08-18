import { useEffect, useState } from 'react';
import { api } from '../api';
import type { EventoResumen } from '../types';
import { Juego } from './Juego';
import { EventoVista } from './EventoVista';
import { EventoT1 } from './EventoT1';
import { EventoT2 } from './EventoT2';
import { EventoT3 } from './EventoT3';
import { Impulsos } from './Impulsos';
import { AyudaSeccion } from './AyudaSeccion';

// explicación de cada minijuego (se abre sola la 1ª vez y se reabre con el "?")
const AYUDA_MJ: Record<string, { titulo: string; texto: React.ReactNode }> = {
  principal: { titulo: 'Simulador', texto: <>Tu cartera de siempre. Compra y vende acciones <b>reales</b> del IPSA con dinero virtual, a precios y dividendos reales. Practica sin riesgo.</> },
  impulsos: { titulo: 'Impulsos', texto: <>Apuesta diaria: cada día una empresa nueva. ¿<b>SUBE</b> o <b>BAJA</b>? Aciertas: +100%; fallas: pierdes lo apostado; sin cambio: recuperas. Recibes un bono de +10 cada lunes y compites en su ranking.</> },
  tipo1: { titulo: 'Inversión (temporada)', texto: <>Recibes una <b>cartera aparte</b> con dinero virtual solo para el evento. Haz crecer tu capital comprando y vendiendo; al cierre gana quien más rinda. No afecta tu cartera principal.</> },
  tipo2: { titulo: 'Adivinación', texto: <>Ordena las empresas de la que <b>más subirá</b> a la que <b>más bajará</b> y estima cuánto. Ganas puntos por acertar el orden y la magnitud, con bonus si aciertas todo.</> },
  tipo3: { titulo: 'Predicción', texto: <>Antes de que salgan los <b>estados financieros</b>, predice si cada indicador sube o baja. Ganas por cada acierto, con bonus si aciertas todos.</> },
};

export function Simulador({ onVerEmpresa }: { onVerEmpresa?: (id: string) => void } = {}) {
  const [eventos, setEventos] = useState<EventoResumen[]>([]);
  const [tab, setTab] = useState<string>('principal');
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    api.eventos()
      .then(setEventos)
      .catch(() => setEventos([]));
  }, []);

  const activo = eventos.find((e) => e.clave === tab);

  return (
    <div>
      <div className="mb-4 flex items-center gap-1.5 border-b border-steel-800 pb-0">
        <BrowserTab activo={tab === 'principal'} onClick={() => setTab('principal')}>Principal</BrowserTab>
        <BrowserTab activo={tab === 'impulsos'} onClick={() => setTab('impulsos')}>⚡ Impulsos</BrowserTab>
        {eventos.length > 0 && (
          <div className="relative -mb-px">
            <BrowserTab activo={!!activo} onClick={() => setMenu((m) => !m)}>
              {activo ? activo.nombre.replace('Evento Temporada de ', '') : `Eventos (${eventos.length})`} ▾
            </BrowserTab>
            {menu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
                <div className="absolute left-0 top-full z-20 mt-1 w-60 overflow-hidden rounded-xl border border-steel-800 bg-graphite-900 shadow-xl">
                  {eventos.map((e) => {
                    const color = e.estado === 'en_curso' ? 'bg-up' : e.estado === 'finalizado' ? 'bg-down' : e.estado === 'cerrado' ? 'bg-amber-400' : 'bg-ink-faint';
                    return (
                      <button key={e.clave} onClick={() => { setTab(e.clave); setMenu(false); }}
                        className={'flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-graphite-950 ' + (tab === e.clave ? 'text-accent' : 'text-ink')}>
                        <span className={'h-1.5 w-1.5 shrink-0 rounded-full ' + color} />
                        <span className="flex-1 truncate">{e.nombre.replace('Evento Temporada de ', '')}</span>
                        <span className="text-[10px] uppercase text-ink-faint">{e.tipoNombre}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
        {(() => {
          const mj = tab === 'impulsos' ? 'impulsos' : activo ? 'tipo' + activo.tipo : 'principal';
          const a = AYUDA_MJ[mj];
          return a ? (
            <span className="ml-auto pb-1.5">
              <AyudaSeccion key={mj} clave={'mj_' + mj} titulo={a.titulo}>{a.texto}</AyudaSeccion>
            </span>
          ) : null;
        })()}
      </div>

      {tab === 'impulsos' ? <Impulsos />
        : activo ? (activo.tipo === 1 ? <EventoT1 evento={activo} /> : activo.tipo === 2 ? <EventoT2 clave={activo.clave} onVerEmpresa={onVerEmpresa} /> : activo.tipo === 3 ? <EventoT3 clave={activo.clave} /> : <EventoVista evento={activo} />)
        : <Juego />}
    </div>
  );
}

function BrowserTab({ activo, estado, onClick, children }: { activo: boolean; estado?: string; onClick: () => void; children: React.ReactNode }) {
  const color = estado === 'en_curso' ? 'bg-up' : estado === 'cerrado' ? 'bg-amber-400' : estado === 'proximo' ? 'bg-ink-faint' : null;
  return (
    <button onClick={onClick}
      className={'-mb-px flex shrink-0 items-center gap-1.5 rounded-t-lg border px-3.5 py-2 text-sm transition-colors ' +
        (activo
          ? 'border-steel-800 border-b-graphite-950 bg-graphite-900 text-ink'
          : 'border-transparent text-ink-faint hover:bg-graphite-900/50 hover:text-ink')}>
      {color && <span className={'h-1.5 w-1.5 shrink-0 rounded-full ' + color} />}
      <span className="max-w-[9rem] truncate">{children}</span>
    </button>
  );
}
