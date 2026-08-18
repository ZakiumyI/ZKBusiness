-- ============================================================================
-- ZKBusiness — Carpetas de noticias guardadas (colecciones estilo Instagram)
-- ============================================================================
-- Se aplica después de schema_noticias.sql.
-- ============================================================================

CREATE TABLE carpeta (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    nombre     TEXT NOT NULL,
    creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_carpeta_usuario ON carpeta (usuario_id);

-- una noticia guardada puede estar en una carpeta (o en ninguna = "Todas")
ALTER TABLE noticia_guardada ADD COLUMN IF NOT EXISTS carpeta_id BIGINT REFERENCES carpeta(id) ON DELETE SET NULL;
