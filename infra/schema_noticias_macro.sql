-- ============================================================================
-- ZKBusiness — Noticias macro (nacionales / internacionales / rubro)
-- ============================================================================
-- Unifica las noticias macro en la tabla noticia: empresa_id pasa a ser
-- opcional, y se agrega categoría + resumen. Las de empresa quedan como
-- categoria='empresa'. Idempotente.
-- ============================================================================

ALTER TABLE noticia ALTER COLUMN empresa_id DROP NOT NULL;
ALTER TABLE noticia ADD COLUMN IF NOT EXISTS categoria TEXT NOT NULL DEFAULT 'empresa';
ALTER TABLE noticia ADD COLUMN IF NOT EXISTS resumen TEXT;

CREATE INDEX IF NOT EXISTS idx_noticia_categoria ON noticia (categoria, fecha DESC);
