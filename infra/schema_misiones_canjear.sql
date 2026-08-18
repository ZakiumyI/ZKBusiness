-- ============================================================================
-- ZKBusiness — Canjeo manual de misiones (tocar para reclamar EXP)
-- ============================================================================
-- Las misiones cumplidas ya no otorgan EXP automáticamente: el usuario debe
-- canjearlas. Esta columna marca si la recompensa ya fue reclamada.
-- ============================================================================
ALTER TABLE mision_progreso ADD COLUMN IF NOT EXISTS canjeada    BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE mision_progreso ADD COLUMN IF NOT EXISTS canjeada_en TIMESTAMPTZ;

-- Las que ya estaban completadas (bajo el flujo viejo de auto-otorgar) ya
-- recibieron su EXP: se consideran canjeadas para no duplicar la recompensa.
UPDATE mision_progreso SET canjeada = TRUE, canjeada_en = completada_en
 WHERE completada = TRUE AND canjeada = FALSE;
