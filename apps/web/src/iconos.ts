// Íconos de perfil (PNG reales en /public/iconos/<id>.png).
// El id es la clave del ícono (informado, trader, …), igual que la misión que lo otorga.
export const ICONOS: { id: string; nombre: string }[] = [
  { id: 'informado', nombre: 'El Informado' },
  { id: 'trader', nombre: 'El Trader' },
  { id: 'avaricioso', nombre: 'El Avaricioso' },
  { id: 'diversificado', nombre: 'El Diversificado' },
  { id: 'rey', nombre: 'El Rey' },
  { id: 'fiel', nombre: 'El Fiel' },
  { id: 'jugador', nombre: 'El Jugador' },
  { id: 'vidente', nombre: 'El Vidente' },
  { id: 'observador', nombre: 'El Observador' },
  { id: 'rentista', nombre: 'El Rentista' },
  { id: 'veterano', nombre: 'El Veterano' },
  { id: 'maestro', nombre: 'El Maestro' },
  { id: 'competidor', nombre: 'El Competidor' },
  { id: 'campeon', nombre: 'El Campeón' },
  { id: 'oraculo', nombre: 'El Oráculo' },
  { id: 'adivino', nombre: 'El Adivino' },
  { id: 'millonario', nombre: 'El Millonario' },
  { id: 'liquidador', nombre: 'El Liquidador' },
  { id: 'acumulador', nombre: 'El Acumulador' },
  { id: 'imparable', nombre: 'El Imparable' },
];

// ruta del PNG del ícono. Si no hay id, usa el genérico.
export const iconoSrc = (id: string | null | undefined): string =>
  id ? `/iconos/${id}.png` : '/iconos/base.png';

// nombre legible del ícono
export const nombreIcono = (id: string | null | undefined): string =>
  ICONOS.find((i) => i.id === id)?.nombre ?? 'Novato';

// ¿el id corresponde a un ícono real que tenemos?
export const iconoValido = (id: string | null | undefined): boolean =>
  !!id && ICONOS.some((i) => i.id === id);

// gradiente metálico por nivel (0 = bloqueado). Un brillo diagonal + degradado intenso.
export const gradienteNivel = (nivel: number): string => {
  const G: Record<number, string> = {
    0: 'linear-gradient(150deg, rgba(255,255,255,.08) 0%, rgba(255,255,255,0) 40%), linear-gradient(135deg, #4A4F5A 0%, #363B44 48%, #23272F 100%)',
    1: 'linear-gradient(150deg, rgba(255,255,255,.38) 0%, rgba(255,255,255,0) 42%), linear-gradient(135deg, #FF8A8D 0%, #E5484D 48%, #971A1F 100%)',
    2: 'linear-gradient(150deg, rgba(255,255,255,.45) 0%, rgba(255,255,255,0) 42%), linear-gradient(135deg, #FFE08A 0%, #F5B840 48%, #A96E12 100%)',
    3: 'linear-gradient(150deg, rgba(255,255,255,.34) 0%, rgba(255,255,255,0) 42%), linear-gradient(135deg, #7DE596 0%, #46A758 48%, #1A652C 100%)',
    4: 'linear-gradient(150deg, rgba(255,255,255,.40) 0%, rgba(255,255,255,0) 42%), linear-gradient(135deg, #90E9F8 0%, #4CC3E0 48%, #197E99 100%)',
    5: 'linear-gradient(150deg, rgba(255,255,255,.44) 0%, rgba(255,255,255,0) 42%), linear-gradient(135deg, #D6AEF7 0%, #9B6DDA 48%, #5E3699 100%)',
  };
  return G[Math.min(Math.max(nivel, 0), 5)];
};
