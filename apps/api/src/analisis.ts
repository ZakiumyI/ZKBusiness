import { evaluate } from 'mathjs';
import { catalogo, indicadoresDisponibles } from '../../../packages/catalogo/catalogo';

const IND = new Map(catalogo.indicadores.map((i) => [i.clave, i]));

export interface ResultadoIndicadores {
  valores: Record<string, number>;
  na: Record<string, string[]>;
}

/**
 * Calcula los indicadores aplicables desde los hechos (mismas fórmulas del
 * catálogo que usa el worker Python). La aplicabilidad por arquetipo sale de
 * indicadoresDisponibles; el cálculo se resuelve por punto fijo para las
 * dependencias indicador->indicador.
 */
export function calcularIndicadores(
  hechos: Record<string, number>,
  precios?: Record<string, number>,
): ResultadoIndicadores {
  const ns: Record<string, number> = { ...hechos, ...(precios ?? {}) };
  const disp = indicadoresDisponibles(Object.keys(ns));
  const na: Record<string, string[]> = { ...disp.na };
  const pendientes = [...disp.disponibles];
  const valores: Record<string, number> = {};

  let cambio = true;
  while (cambio) {
    cambio = false;
    for (const clave of [...pendientes]) {
      const ind = IND.get(clave);
      if (!ind) {
        pendientes.splice(pendientes.indexOf(clave), 1);
        continue;
      }
      if (!ind.requiere.every((r) => r in ns)) continue;

      let v: number;
      try {
        v = evaluate(ind.expresion, ns) as number;
      } catch {
        na[clave] = ['error de cálculo'];
        pendientes.splice(pendientes.indexOf(clave), 1);
        cambio = true;
        continue;
      }
      if (!Number.isFinite(v)) {
        na[clave] = ['resultado no finito'];
      } else {
        ns[clave] = v;
        valores[clave] = v;
      }
      pendientes.splice(pendientes.indexOf(clave), 1);
      cambio = true;
    }
  }
  for (const clave of pendientes) if (!(clave in na)) na[clave] = ['dependencias no calculables'];
  return { valores, na };
}
