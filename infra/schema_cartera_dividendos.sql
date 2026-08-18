-- ============================================================================
-- ZKBusiness — Dividendos acreditados a la cartera
-- ============================================================================
-- Columnas que la entidad Cartera espera para acreditar dividendos de forma
-- perezosa (marcador del último dividendo procesado + acumulado recibido).
-- Idempotente.
-- ============================================================================
ALTER TABLE cartera ADD COLUMN IF NOT EXISTS dividendos_recibidos NUMERIC(18,2) NOT NULL DEFAULT 0;
ALTER TABLE cartera ADD COLUMN IF NOT EXISTS ultimo_dividendo     DATE;
