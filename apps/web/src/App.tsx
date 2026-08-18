import { useEffect, useState } from 'react';
import { Activity, Newspaper, Gamepad2, Search, Trophy, Settings } from 'lucide-react';
import { api, getToken } from './api';
import type { IndicadorMeta, Usuario } from './types';
import { Login } from './components/Login';
import { Resumen } from './components/Resumen';
import { Explorar } from './components/Explorar';
import { Simulador } from './components/Simulador';
import { Noticias } from './components/Noticias';
import { Ajustes } from './components/Ajustes';
import { Retos } from './components/Retos';
import { Tutorial } from './components/Tutorial';
import { AyudaSeccion } from './components/AyudaSeccion';

type Tab = 'resumen' | 'noticias' | 'juego' | 'explorar' | 'retos';

// contenido de la ayuda contextual por sección (el tab 'juego' lo maneja el Simulador por minijuego)
const AYUDA: Partial<Record<Tab, { titulo: string; texto: React.ReactNode }>> = {
  resumen: { titulo: 'Resumen', texto: <>Tu vista general: cómo va tu cartera, tu nivel de Inversor y lo más relevante del día.</> },
  noticias: { titulo: 'Noticias reales', texto: <>Hechos esenciales de la CMF y noticias macro <b>reales</b> de Chile. Tócalas para leer el detalle; algunas afectan a empresas que sigues.</> },
  explorar: { titulo: 'Explorar', texto: <>Busca cualquier empresa del IPSA y revisa sus precios, indicadores y estados financieros reales.</> },
  retos: { titulo: 'Retos', texto: <>Tus misiones, los rankings y el detalle de Impulsos. Sube de nivel y compite con el resto.</> },
};

const TABS: { id: Tab; label: string; Icon: typeof Activity }[] = [
  { id: 'resumen', label: 'Resumen', Icon: Activity },
  { id: 'noticias', label: 'Noticias', Icon: Newspaper },
  { id: 'juego', label: 'Simulador', Icon: Gamepad2 },
  { id: 'explorar', label: 'Explorar', Icon: Search },
  { id: 'retos', label: 'Retos', Icon: Trophy },
];

export default function App() {
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(undefined);
  const [metaMap, setMetaMap] = useState<Map<string, IndicadorMeta>>(new Map());
  const [tab, setTab] = useState<Tab>('resumen');
  const [ajustes, setAjustes] = useState(false);
  const [explorarId, setExplorarId] = useState<string | null>(null);
  const [tutorial, setTutorial] = useState(false);

  useEffect(() => {
    api.catalogoIndicadores()
      .then((l) => setMetaMap(new Map(l.map((m) => [m.clave, m]))))
      .catch(() => { /* noop */ });
    if (getToken()) api.me().then(setUsuario).catch(() => setUsuario(null));
    else setUsuario(null);
  }, []);

  // muestra el tutorial la primera vez que hay sesión
  useEffect(() => {
    if (!usuario) return;
    try { if (!localStorage.getItem('zkb_tutorial_visto')) setTutorial(true); } catch { /* */ }
  }, [usuario]);

  const cerrarTutorial = () => {
    try { localStorage.setItem('zkb_tutorial_visto', '1'); } catch { /* */ }
    setTutorial(false);
  };

  const abrirEmpresa = (id: string) => { setExplorarId(id); setTab('explorar'); };

  if (usuario === undefined) {
    return <div className="grid min-h-screen place-items-center text-ink-faint">…</div>;
  }
  if (!usuario) {
    return <Login onAuth={setUsuario} />;
  }

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-10 border-b border-steel-800 bg-graphite-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-5 py-3.5">
          <span className="font-display text-lg font-semibold tracking-tight">
            ZK<span className="text-accent">B</span>
          </span>
          <div className="flex items-center gap-3">
            {!ajustes && AYUDA[tab] && (
              <AyudaSeccion key={tab} clave={tab} titulo={AYUDA[tab]!.titulo} suprimir={tutorial}>
                {AYUDA[tab]!.texto}
              </AyudaSeccion>
            )}
            <button
              onClick={() => setAjustes(true)}
              className={'flex items-center gap-1.5 text-xs transition-colors ' + (ajustes ? 'text-accent' : 'text-ink-muted hover:text-ink')}
            >
              <Settings size={16} /> Ajustes
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-6">
        {ajustes ? (
          <Ajustes
            usuario={usuario}
            onActualizar={setUsuario}
            onSalir={() => { setUsuario(null); setAjustes(false); }}
          />
        ) : (
          <>
            {tab === 'resumen' && <Resumen onSelect={abrirEmpresa} />}
        {tab === 'explorar' && (
          <Explorar
            id={explorarId}
            onOpen={setExplorarId}
            onBack={() => setExplorarId(null)}
            metaMap={metaMap}
          />
        )}
        {tab === 'noticias' && <Noticias />}
        {tab === 'juego' && <Simulador onVerEmpresa={abrirEmpresa} />}
        {tab === 'retos' && <Retos />}
          </>
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-steel-800 bg-graphite-900">
        <div className="mx-auto flex max-w-2xl">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => { setTab(id); setAjustes(false); }}
              className={
                'flex flex-1 flex-col items-center gap-1 py-2 text-[10px] transition-colors ' +
                (tab === id && !ajustes ? 'text-accent' : 'text-ink-faint hover:text-ink-muted')
              }
            >
              <Icon size={20} strokeWidth={tab === id && !ajustes ? 2.2 : 1.8} />
              {label}
            </button>
          ))}
        </div>
      </nav>
      {tutorial && <Tutorial onCerrar={cerrarTutorial} />}
    </div>
  );
}
