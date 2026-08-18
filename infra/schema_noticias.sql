-- ============================================================================
-- ZKBusiness — Esquema de noticias (feed)
-- ============================================================================
-- Se aplica después de schema_zkb.sql y schema_cuentas.sql.
-- Guardamos fecha + materia + link al documento oficial; NUNCA el texto
-- completo (se redirige a la fuente). Fuente inicial: 'CMF' (hechos esenciales).
-- ============================================================================

CREATE TABLE noticia (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    fuente     TEXT NOT NULL,            -- 'CMF', luego 'RSS:DF', etc.
    fecha      DATE NOT NULL,
    titulo     TEXT NOT NULL,            -- materia del hecho esencial
    url        TEXT NOT NULL,            -- link al PDF/documento oficial
    creado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (empresa_id, fuente, url)     -- upsert idempotente del worker
);

CREATE INDEX idx_noticia_fecha ON noticia (fecha DESC);
CREATE INDEX idx_noticia_empresa ON noticia (empresa_id);

CREATE TABLE noticia_guardada (
    usuario_id BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    noticia_id BIGINT NOT NULL REFERENCES noticia(id) ON DELETE CASCADE,
    creado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (usuario_id, noticia_id)
);
