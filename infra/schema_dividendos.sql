-- ============================================================================
-- ZKBusiness — Dividendos
-- ============================================================================
-- Monto por acción pagado en cada fecha (fuente: Yahoo por ahora).
-- Se aplica después de schema_zkb.sql.
-- ============================================================================

CREATE TABLE dividendo (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    fecha      DATE NOT NULL,
    monto      NUMERIC(18,4) NOT NULL,   -- por acción
    moneda     TEXT NOT NULL DEFAULT 'CLP',
    fuente     TEXT NOT NULL DEFAULT 'yahoo',
    UNIQUE (empresa_id, fecha)
);
CREATE INDEX idx_dividendo_empresa ON dividendo (empresa_id, fecha DESC);
