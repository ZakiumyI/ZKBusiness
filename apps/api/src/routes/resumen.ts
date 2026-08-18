import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { Empresa } from '../entities/Empresa';
import { Precio } from '../entities/Precio';

export const resumenRouter = Router();

// GET /resumen -> por empresa: último cierre, variación del día y del trimestre.
// Público (los precios lo son); el front reordena por "seguidas" si hay sesión.
resumenRouter.get('/', async (_req, res) => {
  const empresas = await AppDataSource.getRepository(Empresa).find({
    order: { razonSocial: 'ASC' },
  });
  const precioRepo = AppDataSource.getRepository(Precio);

  const out = [];
  for (const e of empresas) {
    const precios = await precioRepo.find({
      where: { empresaId: e.id },
      order: { fecha: 'DESC' },
      take: 120, // ~medio año de ruedas: alcanza para el punto de hace un trimestre
    });
    const base = { id: e.id, razonSocial: e.razonSocial, sector: e.sector };
    if (precios.length === 0) {
      out.push({ ...base, cierre: null, varDiaPct: null, varTrimestrePct: null });
      continue;
    }
    const ultimo = Number(precios[0].cierre);
    const anterior = precios[1] ? Number(precios[1].cierre) : null;

    const objetivo = new Date(precios[0].fecha);
    objetivo.setDate(objetivo.getDate() - 90);
    const objIso = objetivo.toISOString().slice(0, 10);
    const trim = precios.find((p) => p.fecha <= objIso);
    const trimClose = trim ? Number(trim.cierre) : null;

    out.push({
      ...base,
      cierre: ultimo,
      varDiaPct: anterior !== null && anterior !== 0 ? (ultimo - anterior) / anterior : null,
      varTrimestrePct: trimClose !== null && trimClose !== 0 ? (ultimo - trimClose) / trimClose : null,
    });
  }
  res.json(out);
});
