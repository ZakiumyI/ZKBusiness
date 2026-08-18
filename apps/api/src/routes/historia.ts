import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { Cartera } from '../entities/Cartera';
import { Transaccion } from '../entities/Transaccion';
import { Precio } from '../entities/Precio';
import { Dividendo } from '../entities/Dividendo';
import { Empresa } from '../entities/Empresa';
import { authMiddleware, AuthedRequest } from '../auth';

export const historiaRouter = Router();
historiaRouter.use(authMiddleware);

function iso(d: unknown): string {
  if (typeof d === 'string') return d.slice(0, 10);
  const x = d as Date;
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

function mesesEntre(inicio: string, hasta: string): number {
  const [ay, am, ad] = inicio.split('-').map(Number);
  const [by, bm, bd] = hasta.split('-').map(Number);
  let m = (by - ay) * 12 + (bm - am);
  if (bd < ad) m -= 1; // aún no se cumple el mes
  return Math.max(0, m);
}

// precios de una empresa como arreglo ascendente {fecha, cierre}
async function serieprecios(empresaId: string, desde: string) {
  const filas = await AppDataSource.getRepository(Precio)
    .createQueryBuilder('p')
    .select(["to_char(p.fecha, 'YYYY-MM-DD') AS fecha", 'p.cierre AS cierre'])
    .where('p.empresaId = :e AND p.fecha >= :d', { e: empresaId, d: desde })
    .orderBy('p.fecha', 'ASC')
    .getRawMany();
  return filas.map((f) => ({ fecha: String(f.fecha), cierre: Number(f.cierre) }));
}

// GET /historia  -> serie de valor de cartera + resumen de P&L por empresa
historiaRouter.get('/', async (req: AuthedRequest, res) => {
  const cartera = await AppDataSource.getRepository(Cartera).findOne({ where: { usuarioId: req.userId, tipo: 'principal' } });
  if (!cartera) { res.json({ serie: [], resumen: [] }); return; }

  const txs = await AppDataSource.getRepository(Transaccion).find({ where: { carteraId: cartera.id }, order: { fecha: 'ASC' } });
  txs.forEach((t) => { t.fecha = iso(t.fecha); });
  const empresaIds = [...new Set(txs.map((t) => t.empresaId))];
  const empresas = empresaIds.length
    ? await AppDataSource.getRepository(Empresa).findByIds(empresaIds)
    : [];
  const nombre = new Map(empresas.map((e) => [e.id, e.razonSocial]));
  const sectorDe = new Map(empresas.map((e) => [e.id, e.sector]));

  // precios por empresa + calendario global de fechas
  const precios = new Map<string, { fecha: string; cierre: number }[]>();
  const fechasSet = new Set<string>();
  for (const id of empresaIds) {
    const s = await serieprecios(id, cartera.inicio);
    precios.set(id, s);
    s.forEach((p) => fechasSet.add(p.fecha));
  }
  const fechas = [...fechasSet].sort();

  // dividendos de las empresas operadas -> por fecha, y sus fechas al calendario
  const dividendos = empresaIds.length
    ? await AppDataSource.getRepository(Dividendo).createQueryBuilder('d')
        .where('d.empresaId IN (:...ids) AND d.fecha >= :desde', { ids: empresaIds, desde: cartera.inicio })
        .getMany()
    : [];
  const divPorFecha = new Map<string, { empresaId: string; monto: number }[]>();
  for (const d of dividendos) {
    const f = iso(d.fecha);
    if (!divPorFecha.has(f)) divPorFecha.set(f, []);
    divPorFecha.get(f)!.push({ empresaId: d.empresaId, monto: Number(d.monto) });
    fechasSet.add(f);
  }
  const fechasConDiv = [...fechasSet].sort();
  const divPorEmp = new Map<string, number>();

  const capitalInicial = Number(cartera.capitalInicial);
  const aporteMensual = Number(cartera.aporteMensual);
  const esMensual = cartera.modo === 'inicial_mensual';

  // punteros de precio por empresa (avanzan con el calendario)
  const punteros = new Map(empresaIds.map((id) => [id, { idx: 0, last: 0 }]));
  const holdings = new Map<string, number>(empresaIds.map((id) => [id, 0]));
  let cash = capitalInicial;
  let txIdx = 0;
  let mesesAcreditados = 0;

  const serie = [];
  for (const fecha of fechasConDiv) {
    if (esMensual) {
      const meses = mesesEntre(cartera.inicio, fecha);
      while (mesesAcreditados < meses) { cash += aporteMensual; mesesAcreditados++; }
    }
    while (txIdx < txs.length && txs[txIdx].fecha <= fecha) {
      const t = txs[txIdx];
      const monto = Number(t.monto); const cant = Number(t.cantidad);
      if (t.tipo === 'compra') { cash -= monto; holdings.set(t.empresaId, (holdings.get(t.empresaId) ?? 0) + cant); }
      else { cash += monto; holdings.set(t.empresaId, (holdings.get(t.empresaId) ?? 0) - cant); }
      txIdx++;
    }
    // dividendos cobrados este día: acciones que tenías × monto por acción
    const divsHoy = divPorFecha.get(fecha);
    if (divsHoy) {
      for (const dv of divsHoy) {
        const cant = holdings.get(dv.empresaId) ?? 0;
        if (cant > 0) {
          const cobro = cant * dv.monto;
          cash += cobro;
          divPorEmp.set(dv.empresaId, (divPorEmp.get(dv.empresaId) ?? 0) + cobro);
        }
      }
    }
    // valorizar posiciones al precio vigente en esta fecha
    let valorActivos = 0;
    for (const id of empresaIds) {
      const arr = precios.get(id)!; const pt = punteros.get(id)!;
      while (pt.idx < arr.length && arr[pt.idx].fecha <= fecha) { pt.last = arr[pt.idx].cierre; pt.idx++; }
      valorActivos += (holdings.get(id) ?? 0) * pt.last;
    }
    const aportado = capitalInicial + mesesAcreditados * aporteMensual;
    serie.push({
      fecha,
      valorActivos: Math.round(valorActivos),
      efectivo: Math.round(cash),
      valorTotal: Math.round(cash + valorActivos),
      aportado: Math.round(aportado),
    });
  }
  // el último punto se alinea con la cartera real (evita desfase por acreditación)
  if (serie.length) {
    const u = serie[serie.length - 1];
    u.efectivo = Math.round(Number(cartera.efectivo));
    u.aportado = Math.round(Number(cartera.aportado));
    u.valorTotal = u.efectivo + u.valorActivos;
  }

  // resumen de P&L por empresa (realizado + no realizado, al cierre más reciente)
  const resumen = empresaIds.map((id) => {
    const suyas = txs.filter((t) => t.empresaId === id);
    let invertido = 0, recuperado = 0, cantidad = 0;
    for (const t of suyas) {
      if (t.tipo === 'compra') { invertido += Number(t.monto); cantidad += Number(t.cantidad); }
      else { recuperado += Number(t.monto); cantidad -= Number(t.cantidad); }
    }
    const arr = precios.get(id)!;
    const ultimo = arr.length ? arr[arr.length - 1].cierre : 0;
    const valorFinal = cantidad * ultimo;
    const dividendosEmp = divPorEmp.get(id) ?? 0;
    return {
      empresaId: id,
      razonSocial: nombre.get(id) ?? '',
      sector: sectorDe.get(id) ?? null,
      ganancia: Math.round((recuperado + valorFinal + dividendosEmp) - invertido),
    };
  }).sort((a, b) => b.ganancia - a.ganancia);

  res.json({ serie, resumen });
});

// GET /historia/:empresaId  -> P&L acumulado con una empresa en el tiempo
historiaRouter.get('/:empresaId', async (req: AuthedRequest, res) => {
  const cartera = await AppDataSource.getRepository(Cartera).findOne({ where: { usuarioId: req.userId, tipo: 'principal' } });
  if (!cartera) { res.json({ serie: [] }); return; }
  const id = req.params.empresaId;
  const txs = await AppDataSource.getRepository(Transaccion).find({
    where: { carteraId: cartera.id, empresaId: id }, order: { fecha: 'ASC' },
  });
  txs.forEach((t) => { t.fecha = iso(t.fecha); });
  if (txs.length === 0) { res.json({ serie: [] }); return; }
  const precios = await serieprecios(id, txs[0].fecha);
  const dividendos = await AppDataSource.getRepository(Dividendo).find({
    where: { empresaId: id }, order: { fecha: 'ASC' },
  });
  const divs = dividendos.map((d) => ({ fecha: iso(d.fecha), monto: Number(d.monto) }));

  let invertido = 0, recuperado = 0, cantidad = 0, txIdx = 0, last = 0, pIdx = 0;
  let divIdx = 0, dividendosAcum = 0;
  const serie = [];
  for (const p of precios) {
    while (txIdx < txs.length && txs[txIdx].fecha <= p.fecha) {
      const t = txs[txIdx];
      if (t.tipo === 'compra') { invertido += Number(t.monto); cantidad += Number(t.cantidad); }
      else { recuperado += Number(t.monto); cantidad -= Number(t.cantidad); }
      txIdx++;
    }
    // dividendos cobrados hasta esta fecha (con las acciones que tenías)
    while (divIdx < divs.length && divs[divIdx].fecha <= p.fecha) {
      if (cantidad > 0) dividendosAcum += cantidad * divs[divIdx].monto;
      divIdx++;
    }
    last = p.cierre; pIdx++;
    const valor = cantidad * last;
    serie.push({
      fecha: p.fecha,
      ganancia: Math.round((recuperado + valor + dividendosAcum) - invertido),
      valor: Math.round(valor),
      invertido: Math.round(invertido - recuperado),
    });
  }
  res.json({ serie });
});
