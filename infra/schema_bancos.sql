-- ============================================================================
-- ZKBusiness — Régimen bancario (Fase 1: bancos como entidades operables)
-- ============================================================================
-- Agrega los 4 bancos del IPSA. Reportan con contabilidad bancaria (distinta a
-- la industrial), así que NO tienen indicadores fundamentales por ahora; sí
-- tienen precio, noticias (hechos CMF) y dividendos. La marca es_banco permite
-- a la ficha mostrarlo con elegancia.
-- Idempotente.
-- ============================================================================

ALTER TABLE empresa ADD COLUMN IF NOT EXISTS es_banco BOOLEAN NOT NULL DEFAULT FALSE;

INSERT INTO empresa (rut, dv, razon_social, sector, tiene_bloque_bancario, presentacion_resultado, es_banco) VALUES
  (97004000, '5', 'Banco de Chile',                  'Bancos', false, 'funcion', true),
  (97006000, '6', 'Banco de Crédito e Inversiones',  'Bancos', false, 'funcion', true),
  (97023000, '9', 'Itaú Corpbanca',                  'Bancos', false, 'funcion', true),
  (97036000, 'K', 'Banco Santander Chile',           'Bancos', false, 'funcion', true)
ON CONFLICT (rut) DO UPDATE SET es_banco = true, sector = 'Bancos';
