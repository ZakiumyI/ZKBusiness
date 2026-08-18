import { Router } from 'express';
import { catalogo } from '../../../../packages/catalogo/catalogo';

export const catalogoRouter = Router();

// GET /catalogo/indicadores  -> metadata para el modal (fórmula + descripción)
catalogoRouter.get('/indicadores', (_req, res) => {
  res.json(
    catalogo.indicadores.map((i: {
      clave: string; nombre: string; familia: string; latex: string;
      dependencia: string; descripcion?: string; nota?: string;
    }) => ({
      clave: i.clave,
      nombre: i.nombre,
      familia: i.familia,
      latex: i.latex,
      dependencia: i.dependencia,
      descripcion: i.descripcion ?? null,
      nota: i.nota ?? null,
    })),
  );
});
