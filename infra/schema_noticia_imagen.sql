-- ============================================================================
-- ZKBusiness — Imagen en noticias (para el modal de vista previa)
-- ============================================================================
ALTER TABLE noticia ADD COLUMN IF NOT EXISTS imagen TEXT;
