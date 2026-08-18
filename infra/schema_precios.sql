-- ============================================================================
-- ZKBusiness — Esquema de precios (reloj rápido, Fase 2)
-- ============================================================================
-- Se aplica después de schema_zkb.sql. Precio de cierre diario desde Yahoo.
-- Alimenta el Resumen (subió/bajó hoy) y el juego (marcar carteras a mercado).
-- ============================================================================

ALTER TABLE empresa ADD COLUMN IF NOT EXISTS ticker_yahoo TEXT;

CREATE TABLE IF NOT EXISTS precio (
    empresa_id BIGINT NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    fecha      DATE NOT NULL,
    cierre     NUMERIC(18,4) NOT NULL,
    moneda     TEXT NOT NULL DEFAULT 'CLP',
    fuente     TEXT NOT NULL DEFAULT 'yahoo',
    PRIMARY KEY (empresa_id, fecha)
);

CREATE INDEX IF NOT EXISTS idx_precio_empresa_fecha ON precio (empresa_id, fecha DESC);
