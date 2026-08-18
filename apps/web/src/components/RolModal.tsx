import { useState } from 'react';
import { GraduationCap, Briefcase, TrendingUp, Compass, Check } from 'lucide-react';

const ROLES = [
  { id: 'Estudiante', Icon: GraduationCap, desc: 'Estoy aprendiendo' },
  { id: 'Profesional/Empresario', Icon: Briefcase, desc: 'Trabajo o emprendo' },
  { id: 'Inversionista', Icon: TrendingUp, desc: 'Ya invierto' },
  { id: 'Curioso/Otro', Icon: Compass, desc: 'Solo explorando' },
];

const CONOCIMIENTO = [
  { id: 'Nunca he invertido', desc: 'Parto de cero' },
  { id: 'Lo básico', desc: 'Entiendo lo esencial' },
  { id: 'Ocasionalmente', desc: 'Invierto de vez en cuando' },
  { id: 'Activamente', desc: 'Invierto seguido' },
];

export function RolModal({ onListo, onAtras, enviando }: {
  onListo: (rol: string, conocimiento: string) => void;
  onAtras: () => void;
  enviando: boolean;
}) {
  const [rol, setRol] = useState<string | null>(null);
  const [con, setCon] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-5">
      <div className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-3xl border border-steel-800 bg-graphite-900 p-6">
        <h2 className="font-display text-xl font-semibold text-ink">Para conocerte mejor</h2>
        <p className="mt-1 text-sm text-ink-muted">Así podemos ir adaptando la app a ti. (Puedes cambiarlo después.)</p>

        <h3 className="mb-2 mt-5 text-xs font-medium uppercase tracking-wide text-ink-faint">¿Con qué te identificas?</h3>
        <div className="grid grid-cols-2 gap-2.5">
          {ROLES.map(({ id, Icon, desc }) => {
            const sel = rol === id;
            return (
              <button key={id} onClick={() => setRol(id)}
                className={'flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition-colors ' + (sel ? 'border-accent bg-accent/10' : 'border-steel-800 hover:border-steel-700')}>
                <Icon size={22} className={sel ? 'text-accent' : 'text-ink-muted'} />
                <span className={'text-sm font-medium ' + (sel ? 'text-accent' : 'text-ink')}>{id}</span>
                <span className="text-[11px] text-ink-faint">{desc}</span>
              </button>
            );
          })}
        </div>

        <h3 className="mb-2 mt-5 text-xs font-medium uppercase tracking-wide text-ink-faint">¿Cuánto sabes de acciones?</h3>
        <div className="space-y-2">
          {CONOCIMIENTO.map(({ id, desc }) => {
            const sel = con === id;
            return (
              <button key={id} onClick={() => setCon(id)}
                className={'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ' + (sel ? 'border-accent bg-accent/10' : 'border-steel-800 hover:border-steel-700')}>
                <span className={'grid h-5 w-5 shrink-0 place-items-center rounded-full border ' + (sel ? 'border-accent bg-accent text-graphite-950' : 'border-steel-700')}>
                  {sel && <Check size={13} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={'block text-sm ' + (sel ? 'text-accent' : 'text-ink')}>{id}</span>
                  <span className="block text-[11px] text-ink-faint">{desc}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex gap-2">
          <button onClick={onAtras} disabled={enviando}
            className="rounded-xl border border-steel-800 px-4 py-2.5 text-sm text-ink-muted hover:text-ink disabled:opacity-50">
            Atrás
          </button>
          <button onClick={() => rol && con && onListo(rol, con)} disabled={!rol || !con || enviando}
            className="flex-1 rounded-xl bg-accent py-2.5 text-sm font-medium text-graphite-950 hover:opacity-90 disabled:opacity-40">
            {enviando ? 'Creando cuenta…' : 'Crear cuenta'}
          </button>
        </div>
      </div>
    </div>
  );
}
