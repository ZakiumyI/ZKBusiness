import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { Empresa } from '../entities/Empresa';
import { Reporte } from '../entities/Reporte';
import { Precio } from '../entities/Precio';
import { Hecho } from '../entities/Hecho';
import { Dividendo } from '../entities/Dividendo';
import { IndicadorBanco } from '../entities/IndicadorBanco';
import { calcularIndicadores } from '../analisis';

export const empresasRouter = Router();

// catálogo de presentación de los indicadores bancarios (etiqueta, grupo, unidad)
const INDIC_BANCO: Record<string, { nombre: string; grupo: string; unidad: 'monto' | 'pct' }> = {
  activos_bancarios: { nombre: 'Activos totales', grupo: 'Situación', unidad: 'monto' },
  colocaciones: { nombre: 'Colocaciones', grupo: 'Situación', unidad: 'monto' },
  depositos: { nombre: 'Depósitos', grupo: 'Situación', unidad: 'monto' },
  patrimonio_banco: { nombre: 'Patrimonio', grupo: 'Situación', unidad: 'monto' },
  margen_interes: { nombre: 'Margen de interés neto', grupo: 'Resultados', unidad: 'monto' },
  provisiones: { nombre: 'Gasto en provisiones', grupo: 'Resultados', unidad: 'monto' },
  resultado_op: { nombre: 'Resultado operacional', grupo: 'Resultados', unidad: 'monto' },
  utilidad_banco: { nombre: 'Utilidad del ejercicio', grupo: 'Resultados', unidad: 'monto' },
  roe: { nombre: 'ROE', grupo: 'Ratios', unidad: 'pct' },
  roa: { nombre: 'ROA', grupo: 'Ratios', unidad: 'pct' },
  basilea: { nombre: 'Adecuación de capital (Basilea)', grupo: 'Ratios', unidad: 'pct' },
};
const ORDEN_GRUPOS = ['Situación', 'Resultados', 'Ratios'];

function serializarEmpresa(e: Empresa) {
  return {
    id: e.id,
    rut: e.rut,
    dv: e.dv,
    razonSocial: e.razonSocial,
    sector: e.sector,
    tieneBloqueBancario: e.tieneBloqueBancario,
    presentacionResultado: e.presentacionResultado,
    esBanco: e.esBanco,
  };
}

// GET /empresas/sectores  -> rubros distintos
empresasRouter.get('/sectores', async (_req, res) => {
  const rows = await AppDataSource.getRepository(Empresa)
    .createQueryBuilder('e')
    .select('DISTINCT e.sector', 'sector')
    .where('e.sector IS NOT NULL')
    .orderBy('sector', 'ASC')
    .getRawMany();
  res.json(rows.map((r) => r.sector));
});

// GET /empresas?sector=Retail
empresasRouter.get('/', async (req, res) => {
  const sector = req.query.sector as string | undefined;
  const empresas = await AppDataSource.getRepository(Empresa).find({
    where: sector ? { sector } : {},
    order: { razonSocial: 'ASC' },
  });
  res.json(empresas.map(serializarEmpresa));
});

// GET /empresas/:id/banco  -> indicadores bancarios del último mes disponible
empresasRouter.get('/:id/banco', async (req, res) => {
  const repo = AppDataSource.getRepository(IndicadorBanco);
  // último período con datos para esta empresa
  const ultimo = await repo.createQueryBuilder('i')
    .select(['i.anio AS anio', 'i.mes AS mes'])
    .where('i.empresaId = :id', { id: Number(req.params.id) })
    .orderBy('i.anio', 'DESC').addOrderBy('i.mes', 'DESC')
    .limit(1).getRawOne();
  if (!ultimo) { res.json({ disponible: false }); return; }

  const filas = await repo.find({ where: { empresaId: Number(req.params.id), anio: ultimo.anio, mes: ultimo.mes } });
  const porClave = new Map(filas.map((f) => [f.indicador, Number(f.valor)]));

  const grupos = ORDEN_GRUPOS.map((g) => ({
    grupo: g,
    items: Object.entries(INDIC_BANCO)
      .filter(([clave, m]) => m.grupo === g && porClave.has(clave))
      .map(([clave, m]) => ({ clave, nombre: m.nombre, unidad: m.unidad, valor: porClave.get(clave)! })),
  })).filter((g) => g.items.length > 0);

  res.json({
    disponible: true,
    periodo: { anio: ultimo.anio, mes: ultimo.mes },
    grupos,
    fuente: 'CMF',
    fuenteUrl: 'https://www.cmfchile.cl',
  });
});
empresasRouter.get('/:id/precios/ultimo', async (req, res) => {
  const precios = await AppDataSource.getRepository(Precio).find({
    where: { empresaId: req.params.id },
    order: { fecha: 'DESC' },
    take: 2,
  });
  if (precios.length === 0) {
    res.status(404).json({ error: 'sin precios' });
    return;
  }
  const ultimo = Number(precios[0].cierre);
  const anterior = precios[1] ? Number(precios[1].cierre) : null;
  res.json({
    fecha: precios[0].fecha,
    cierre: ultimo,
    cierreAnterior: anterior,
    variacion: anterior !== null ? ultimo - anterior : null,
    variacionPct: anterior !== null && anterior !== 0 ? (ultimo - anterior) / anterior : null,
  });
});

// GET /empresas/:id/precios?desde=YYYY-MM-DD  -> serie de cierres
empresasRouter.get('/:id/precios', async (req, res) => {
  const desde = req.query.desde as string | undefined;
  const qb = AppDataSource.getRepository(Precio)
    .createQueryBuilder('p')
    .where('p.empresaId = :id', { id: req.params.id });
  if (desde) qb.andWhere('p.fecha >= :desde', { desde });
  const precios = await qb.orderBy('p.fecha', 'ASC').getMany();
  res.json(precios.map((p) => ({ fecha: p.fecha, cierre: Number(p.cierre) })));
});

// GET /empresas/:id/serie  -> indicadores por trimestre (flujos de-acumulados)
empresasRouter.get('/:id/serie', async (req, res) => {
  const reportes = await AppDataSource.getRepository(Reporte).find({
    where: { empresaId: req.params.id },
    order: { fechaCierre: 'ASC' },
  });
  if (reportes.length === 0) { res.json([]); return; }

  const hechoRepo = AppDataSource.getRepository(Hecho);
  // hechos de cada reporte: clave -> { valor, periodoTipo }
  const porReporte = new Map<string, Map<string, { valor: number; dur: boolean }>>();
  for (const r of reportes) {
    const hechos = await hechoRepo.find({ where: { reporteId: r.id } });
    const m = new Map<string, { valor: number; dur: boolean }>();
    for (const h of hechos) m.set(h.concepto, { valor: Number(h.valor), dur: h.periodoTipo === 'duration' });
    porReporte.set(r.id, m);
  }

  const serie = [];
  for (let i = 0; i < reportes.length; i++) {
    const r = reportes[i];
    const actual = porReporte.get(r.id)!;
    // reporte previo del MISMO año: para de-acumular los flujos
    const prev = i > 0 && reportes[i - 1].anio === r.anio ? porReporte.get(reportes[i - 1].id) : undefined;

    const valores: Record<string, number> = {};
    for (const [clave, h] of actual) {
      if (h.dur && prev && prev.has(clave)) {
        valores[clave] = h.valor - prev.get(clave)!.valor; // trimestre = YTD - YTD previo
      } else {
        valores[clave] = h.valor; // saldo (instant) o primer trimestre del año
      }
    }
    const { valores: indicadores, na } = calcularIndicadores(valores);
    serie.push({
      fecha: r.fechaCierre,
      anio: r.anio,
      trimestre: r.trimestre,
      indicadores,
      na,
    });
  }
  res.json(serie);
});

// GET /empresas/:id/dividendos  -> pagos + yield de los últimos 12 meses
empresasRouter.get('/:id/dividendos', async (req, res) => {
  const dividendos = await AppDataSource.getRepository(Dividendo).find({
    where: { empresaId: req.params.id },
    order: { fecha: 'DESC' },
  });
  const ultimoPrecio = await AppDataSource.getRepository(Precio).findOne({
    where: { empresaId: req.params.id },
    order: { fecha: 'DESC' },
  });
  const corte = new Date();
  corte.setDate(corte.getDate() - 365);
  const corteISO = corte.toISOString().slice(0, 10);
  const montoTtm = dividendos
    .filter((d) => d.fecha >= corteISO)
    .reduce((s, d) => s + Number(d.monto), 0);
  const precio = ultimoPrecio ? Number(ultimoPrecio.cierre) : null;
  res.json({
    dividendos: dividendos.map((d) => ({ fecha: d.fecha, monto: Number(d.monto) })),
    montoTtm,
    yieldTtm: precio && precio > 0 && montoTtm > 0 ? montoTtm / precio : null,
  });
});

// GET /empresas/:id  -> empresa + períodos
empresasRouter.get('/:id', async (req, res) => {
  const empresa = await AppDataSource.getRepository(Empresa).findOne({
    where: { id: req.params.id },
  });
  if (!empresa) {
    res.status(404).json({ error: 'empresa no encontrada' });
    return;
  }
  const reportes = await AppDataSource.getRepository(Reporte).find({
    where: { empresaId: empresa.id },
    order: { fechaCierre: 'DESC' },
  });
  res.json({
    ...serializarEmpresa(empresa),
    reportes: reportes.map((r) => ({
      id: r.id,
      fechaCierre: r.fechaCierre,
      anio: r.anio,
      trimestre: r.trimestre,
      periodicidad: r.periodicidad,
    })),
  });
});
