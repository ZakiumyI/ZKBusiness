// Ícono de empresa. Hoy: monograma con color por rubro (identidad estable por
// empresa, mismo rubro comparte tono). Cuando subas logos reales, implementa
// logoUrlDe() y el componente IconoEmpresa los usará sin más cambios.

const STOP = new Set(['s.a.', 'sa', 's.a', 'de', 'del', 'la', 'las', 'el', 'los', 'y', 'e']);

export function inicialesDe(nombre: string): string {
  const limpio = (w: string) => w.toLowerCase().replace(/[.,()]/g, '');
  const palabras = nombre.split(/\s+/).filter((w) => w && !STOP.has(limpio(w)));
  if (palabras.length === 0) return nombre.slice(0, 2).toUpperCase();
  if (palabras.length === 1) return palabras[0].replace(/[^\p{L}]/gu, '').slice(0, 2).toUpperCase();
  return (palabras[0][0] + palabras[1][0]).toUpperCase();
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

// color determinístico: mismo rubro -> mismo tono, acorde al tema oscuro
export function colorDe(clave: string): { bg: string; fg: string } {
  const hue = hash(clave) % 360;
  return { bg: `hsl(${hue} 32% 20%)`, fg: `hsl(${hue} 55% 70%)` };
}

// Convención futura de logos: cuando existan los assets, devuelve la URL aquí
// (p. ej. `/logos/${ticker}.png`). Por ahora null -> se usa el monograma.
export function logoUrlDe(_ticker?: string | null): string | null {
  return null;
}
