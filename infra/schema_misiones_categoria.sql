-- ============================================================================
-- ZKBusiness — Categoría de misiones (para pestañas de logros)
-- ============================================================================
ALTER TABLE mision ADD COLUMN IF NOT EXISTS categoria TEXT;

UPDATE mision SET categoria = 'Operaciones' WHERE clave IN ('primera_compra','primera_venta','buen_ojo','gran_inversion');
UPDATE mision SET categoria = 'Cartera'     WHERE clave IN ('diversifica','multisector','cartera_solida');
UPDATE mision SET categoria = 'Aprendizaje' WHERE clave IN ('lector');
