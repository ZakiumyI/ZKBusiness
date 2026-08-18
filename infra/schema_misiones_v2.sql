-- ============================================================================
-- ZKBusiness — extensión de misiones para el catálogo nuevo
-- (niveles, íconos, recompensas múltiples, modo de temporada)
-- ============================================================================
ALTER TABLE mision ADD COLUMN IF NOT EXISTS subtitulo            TEXT;
ALTER TABLE mision ADD COLUMN IF NOT EXISTS modo                 TEXT;      -- T1 | T2 | T3 (solo temporada)
ALTER TABLE mision ADD COLUMN IF NOT EXISTS icono                TEXT;      -- ícono que otorga/sube
ALTER TABLE mision ADD COLUMN IF NOT EXISTS recompensa_impulsos  NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE mision ADD COLUMN IF NOT EXISTS recompensa_habilidad NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE mision ADD COLUMN IF NOT EXISTS nivel                INTEGER NOT NULL DEFAULT 1;
ALTER TABLE mision ADD COLUMN IF NOT EXISTS base                 TEXT;      -- familia de la misión (para las de 5 niveles)

-- ampliar la restricción de tipo para los valores nuevos
ALTER TABLE mision DROP CONSTRAINT IF EXISTS mision_tipo_check;
ALTER TABLE mision ADD  CONSTRAINT mision_tipo_check
  CHECK (tipo IN ('fija','semanal','temporal','permanente','temporada','semanal_bono'));

-- clave única para poder recargar el catálogo con upsert
CREATE UNIQUE INDEX IF NOT EXISTS mision_clave_uniq ON mision (clave);
-- índice para listar por familia/nivel
CREATE INDEX IF NOT EXISTS mision_base_nivel_idx ON mision (base, nivel);
