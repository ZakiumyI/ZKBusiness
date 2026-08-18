import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { Reporte } from '../entities/Reporte';
import { Hecho } from '../entities/Hecho';
import { calcularIndicadores } from '../analisis';

export const reportesRouter = Router();

async function cargarHechos(reporteId: string): Promise<Record<string, number>> {
  const hechos = await AppDataSource.getRepository(Hecho).find({ where: { reporteId } });
  const m: Record<string, number> = {};
  for (const h of hechos) m[h.concepto] = Number(h.valor);
  return m;
}

// GET /reportes/:id/hechos  -> las cifras primitivas + subtotales con procedencia
reportesRouter.get('/:id/hechos', async (req, res) => {
  const hechos = await AppDataSource.getRepository(Hecho).find({
    where: { reporteId: req.params.id },
    order: { concepto: 'ASC' },
  });
  res.json(
    hechos.map((h) => ({
      concepto: h.concepto,
      valor: Number(h.valor),
      procedencia: h.procedencia,
      qnameOrigen: h.qnameOrigen,
      periodoTipo: h.periodoTipo,
      fechaFin: h.fechaFin,
    })),
  );
});

// GET /reportes/:id/indicadores  -> indicadores calculados + N/A por arquetipo
reportesRouter.get('/:id/indicadores', async (req, res) => {
  const reporte = await AppDataSource.getRepository(Reporte).findOne({
    where: { id: req.params.id },
    relations: { empresa: true },
  });
  if (!reporte) {
    res.status(404).json({ error: 'reporte no encontrado' });
    return;
  }
  const hechos = await cargarHechos(reporte.id);
  const { valores, na } = calcularIndicadores(hechos);
  res.json({
    empresa: reporte.empresa.razonSocial,
    arquetipo: {
      tieneBloqueBancario: reporte.empresa.tieneBloqueBancario,
      presentacionResultado: reporte.empresa.presentacionResultado,
    },
    periodo: { fechaCierre: reporte.fechaCierre, periodicidad: reporte.periodicidad },
    indicadores: valores,
    na,
  });
});
