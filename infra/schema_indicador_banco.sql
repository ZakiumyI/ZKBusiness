-- ============================================================================
-- ZKBusiness — indicadores mensuales de bancos (fuente: API CMF Bancos)
-- ============================================================================
CREATE TABLE IF NOT EXISTS indicador_banco (
  id           BIGSERIAL PRIMARY KEY,
  empresa_id   INTEGER NOT NULL REFERENCES empresa(id),
  anio         INTEGER NOT NULL,
  mes          INTEGER NOT NULL,
  indicador    TEXT    NOT NULL,   -- clave del catálogo (utilidad_banco, roe, ...)
  valor        NUMERIC NOT NULL,
  actualizado  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, anio, mes, indicador)
);
CREATE INDEX IF NOT EXISTS idx_indicador_banco_empresa ON indicador_banco (empresa_id, anio DESC, mes DESC);
