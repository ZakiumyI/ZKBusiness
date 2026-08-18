import { useState } from 'react';
import { X, TrendingUp, Newspaper, Trophy, LineChart } from 'lucide-react';

// 4 slides de bienvenida. Los íconos hacen de ilustración; se pueden
// reemplazar por capturas reales de la app más adelante.
const SLIDES = [
  {
    Icon: LineChart,
    titulo: 'Bienvenido a ZKB',
    texto: 'Un simulador para aprender a invertir en la bolsa chilena (IPSA) con datos reales y dinero virtual. Cero riesgo, cero plata real.',
  },
  {
    Icon: TrendingUp,
    titulo: 'Simulador realista',
    texto: 'Compra y vende empresas reales del IPSA con precios de cierre reales, ajustes de spread y dividendos reales. Practica como si fuera de verdad.',
  },
  {
    Icon: Newspaper,
    titulo: 'Noticias de verdad',
    texto: 'Hechos esenciales de la CMF y noticias macro reales, orientadas a Chile, para entender qué mueve a cada empresa.',
  },
  {
    Icon: Trophy,
    titulo: 'Compite y sube de nivel',
    texto: 'Juega Impulsos a diario, participa en temporadas y escala en el ranking. Aprender a invertir, pero compitiendo.',
  },
];

export function Tutorial({ onCerrar }: { onCerrar: () => void }) {
  const [i, setI] = useState(0);
  const s = SLIDES[i];
  const ultimo = i === SLIDES.length - 1;
  const Icon = s.Icon;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-5">
      <div className="w-full max-w-sm rounded-3xl border border-steel-800 bg-graphite-900 p-6">
        <div className="flex justify-end">
          <button onClick={onCerrar} className="text-ink-faint hover:text-ink" title="Cerrar"><X size={18} /></button>
        </div>
        <div className="flex flex-col items-center px-2 pb-1 text-center">
          <div className="mb-4 grid h-20 w-20 place-items-center rounded-2xl bg-accent/12 text-accent"><Icon size={36} /></div>
          <h2 className="mb-2 font-display text-xl font-semibold text-ink">{s.titulo}</h2>
          <p className="text-sm leading-relaxed text-ink-muted">{s.texto}</p>
        </div>

        <div className="my-5 flex justify-center gap-1.5">
          {SLIDES.map((_, k) => (
            <span key={k} className={'h-1.5 rounded-full transition-all ' + (k === i ? 'w-5 bg-accent' : 'w-1.5 bg-steel-700')} />
          ))}
        </div>

        <div className="flex gap-2">
          {i > 0 && (
            <button onClick={() => setI(i - 1)} className="rounded-xl border border-steel-800 px-4 py-2.5 text-sm text-ink-muted hover:text-ink">
              Atrás
            </button>
          )}
          <button onClick={() => (ultimo ? onCerrar() : setI(i + 1))}
            className="flex-1 rounded-xl bg-accent py-2.5 text-sm font-medium text-graphite-950 hover:opacity-90">
            {ultimo ? 'Empezar' : 'Siguiente'}
          </button>
        </div>
        {!ultimo && (
          <button onClick={onCerrar} className="mt-2 w-full text-center text-xs text-ink-faint hover:text-ink-muted">
            Saltar
          </button>
        )}
      </div>
    </div>
  );
}
