-- ============================================================================
-- ZKBusiness — ampliación del perfil de usuario (registro completo)
-- ============================================================================
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS apellido         TEXT;
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS pais             TEXT;
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS fecha_nacimiento DATE;
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS rol              TEXT;
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS conocimiento     TEXT;
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS ultimo_login     TIMESTAMPTZ;

-- apodo único, sin distinguir mayúsculas; permite NULL (cuentas viejas sin apodo)
CREATE UNIQUE INDEX IF NOT EXISTS usuario_apodo_uniq ON usuario (lower(apodo)) WHERE apodo IS NOT NULL;
