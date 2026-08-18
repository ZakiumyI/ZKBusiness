-- ============================================================================
-- ZKBusiness — Esquema de cuentas y seguir
-- ============================================================================
-- Se aplica DESPUÉS de schema_zkb.sql (usa la tabla empresa).
-- El sector ya vive en empresa.sector (lo puebla el loader).
-- ============================================================================

CREATE TABLE usuario (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    nombre        TEXT,
    creado_en     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seguir empresas (una fila por usuario-empresa seguida)
CREATE TABLE follow_empresa (
    usuario_id BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    creado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (usuario_id, empresa_id)
);

-- Seguir rubros/sectores (texto libre alineado con empresa.sector)
CREATE TABLE follow_rubro (
    usuario_id BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    sector     TEXT NOT NULL,
    creado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (usuario_id, sector)
);

CREATE INDEX idx_follow_empresa_usuario ON follow_empresa (usuario_id);
CREATE INDEX idx_follow_rubro_usuario   ON follow_rubro (usuario_id);
