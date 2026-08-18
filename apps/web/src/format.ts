const PORCENTAJE = new Set([
  'margen_bruto', 'margen_operacional', 'margen_neto', 'margen_ebitda',
  'roa', 'roe', 'roic', 'dividend_yield',
]);
const DIAS = new Set(['dias_inventario', 'dso', 'dpo', 'ciclo_conversion_efectivo']);

export function fmtIndicador(clave: string, v: number): string {
  if (PORCENTAJE.has(clave)) return `${(v * 100).toFixed(1)}%`;
  if (DIAS.has(clave)) return `${v.toFixed(0)} d`;
  return v.toFixed(2);
}

export function fmtPeso(v: number): string {
  return `$${v.toLocaleString('es-CL', { maximumFractionDigits: 0 })}`;
}

export function fmtPct(v: number): string {
  const s = (v * 100).toFixed(2);
  return `${v >= 0 ? '+' : ''}${s}%`;
}

export const FAMILIAS: { clave: string; nombre: string }[] = [
  { clave: 'liquidez', nombre: 'Liquidez' },
  { clave: 'endeudamiento', nombre: 'Endeudamiento' },
  { clave: 'rentabilidad', nombre: 'Rentabilidad' },
  { clave: 'retorno_capital', nombre: 'Retorno sobre capital' },
  { clave: 'eficiencia', nombre: 'Eficiencia' },
  { clave: 'valoracion', nombre: 'Valoración' },
];
