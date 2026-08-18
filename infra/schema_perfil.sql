-- ============================================================================
-- ZKBusiness — Perfil de usuario (campos adicionales)
-- ============================================================================
-- Se aplica sobre la tabla usuario existente. Idempotente (IF NOT EXISTS).
-- icono: identificador de texto (ej. 'lobo'); los assets se suben más adelante.
-- ============================================================================

ALTER TABLE usuario ADD COLUMN IF NOT EXISTS apodo TEXT;
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS icono TEXT;
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS edad INTEGER;
