/**
 * Crea el evento de APERTURA del lanzamiento: un T1 (Inversión temporal) con
 * CCU ("cocaloca") y Copec. Se puede correr una sola vez, antes de subir.
 *
 * Uso (desde apps/api):
 *   npx tsx scripts/crear_apertura.ts [inicio] [cierre] [resultados]
 * Fechas en formato YYYY-MM-DD. Si no se pasan, usa septiembre 2026 por defecto.
 * El evento queda en estado "próximo" hasta la fecha de inicio y se activa solo.
 */
import { AppDataSource } from '../src/data-source';
import { crearEventoInterno } from '../src/routes/eventos';

const CCU = 90413000;
const COPEC = 90690000;

async function main() {
  const inicio = process.argv[2] || '2026-09-01';
  const cierre = process.argv[3] || '2026-09-28';
  const resultados = process.argv[4] || '2026-09-30';

  await AppDataSource.initialize();
  try {
    const ev = await crearEventoInterno({
      tipo: 1,
      clave: 'apertura_zkb',
      nombre: 'Torneo de Apertura ZKB',
      descripcion: '¡Bienvenido a ZKB! Invierte tu capital virtual entre CCU y Copec y compite por el mejor rendimiento en el lanzamiento.',
      fecha_inicio: inicio,
      fecha_cierre: cierre,
      fecha_resultados: resultados,
      acciones: [CCU, COPEC],
      monto_inicial: 1000000,
      aporte_semanal: 0,
    });
    console.log(`✓ Evento de apertura creado: clave=${ev.clave}  "${ev.nombre}"`);
    console.log(`  Inicio ${inicio} · Cierre ${cierre} · Resultados ${resultados}`);
    console.log(`  Empresas: CCU (${CCU}) y Copec (${COPEC}) · Capital inicial $1.000.000`);
  } catch (e) {
    console.error('No se pudo crear el evento de apertura:', (e as Error).message);
    process.exitCode = 1;
  } finally {
    await AppDataSource.destroy();
  }
}

main();
