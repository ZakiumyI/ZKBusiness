/**
 * Loader del catálogo compartido (catalogo_zkb.json).
 * Misma fuente única que lee el worker Python — cero duplicación.
 * Requiere en tsconfig: "resolveJsonModule": true, "esModuleInterop": true.
 */
import catalogoJson from './catalogo_zkb.json';

export type Estado = 'balance' | 'resultados' | 'flujos';
export type PeriodoTipo = 'instant' | 'duration';
export type Dependencia = 'fundamental' | 'precio';
export type Estrategia = 'directo' | 'derivado' | 'directo_o_derivado';
export type Familia =
  | 'liquidez' | 'endeudamiento' | 'rentabilidad'
  | 'retorno_capital' | 'eficiencia' | 'valoracion';

export interface Primitivo {
  clave: string; nombre: string; estado: Estado; periodo: PeriodoTipo;
  qnames: string[]; nota?: string;
}
export interface Subtotal {
  clave: string; nombre: string; estado: Estado; periodo: PeriodoTipo;
  estrategia: Estrategia; qnames: string[]; derivacion: string;
  requiere: string[]; latex: string; nota?: string;
}
export interface Indicador {
  clave: string; nombre: string; familia: Familia; expresion: string;
  requiere: string[]; latex: string; dependencia: Dependencia;
  promedioSaldo?: boolean; nota?: string;
}
export interface Catalogo {
  version: string; fuente: string; validado_en: string[];
  notas: Record<string, string>;
  arquetipos: Record<string, unknown>;
  primitivos: Primitivo[]; subtotales: Subtotal[]; indicadores: Indicador[];
}

export const catalogo = catalogoJson as unknown as Catalogo;

export const PRIMITIVOS = new Map(catalogo.primitivos.map((c) => [c.clave, c]));
export const SUBTOTALES = new Map(catalogo.subtotales.map((c) => [c.clave, c]));
export const INDICADORES = new Map(catalogo.indicadores.map((c) => [c.clave, c]));

/** Mapa qname -> clave canónica (primitivos + subtotales con qnames). */
export const CATALOGO_QNAMES: Map<string, string> = new Map();
for (const grupo of [catalogo.primitivos, catalogo.subtotales]) {
  for (const c of grupo) for (const q of c.qnames) CATALOGO_QNAMES.set(q, c.clave);
}

/** Indicadores calculables vs N/A dado el set de claves resueltas. */
export function indicadoresDisponibles(clavesPresentes: Iterable<string>) {
  const resueltas = new Set(clavesPresentes);
  const derivables = [...catalogo.subtotales, ...catalogo.indicadores];
  let cambio = true;
  while (cambio) {
    cambio = false;
    for (const c of derivables) {
      if (resueltas.has(c.clave)) continue;
      if (c.requiere.length && c.requiere.every((r) => resueltas.has(r))) {
        resueltas.add(c.clave); cambio = true;
      }
    }
  }
  const disponibles: string[] = [];
  const na: Record<string, string[]> = {};
  for (const i of catalogo.indicadores) {
    const falta = i.requiere.filter((r) => !resueltas.has(r));
    if (falta.length === 0) disponibles.push(i.clave);
    else na[i.clave] = falta;
  }
  return { disponibles, na };
}
