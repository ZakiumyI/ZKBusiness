-- ============================================================================
-- ZKBusiness — Motor de eventos + multi-cartera (Fase C.1)
-- ============================================================================
-- `evento` es genérico: tipo 1 (Inversión), 2 (Adivinación), 3 (Predicción).
-- Los parámetros específicos de cada tipo van en `config` (JSONB), así se
-- crean eventos nuevos con un INSERT sin tocar código.
--
-- Ciclo de vida (derivado de fechas, en código):
--   próximo    hoy < inicio
--   en_curso   inicio <= hoy <= cierre        (se participa / opera)
--   cerrado    cierre < hoy < resultados      (esperando resultados)
--   finalizado hoy >= resultados
-- ============================================================================

CREATE TABLE IF NOT EXISTS evento (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    clave            TEXT UNIQUE NOT NULL,
    tipo             SMALLINT NOT NULL CHECK (tipo IN (1,2,3)),
    nombre           TEXT NOT NULL,
    descripcion      TEXT,
    historia         TEXT,                       -- texto del modal de contexto
    config           JSONB NOT NULL DEFAULT '{}',
    fecha_inicio     DATE NOT NULL,
    fecha_cierre     DATE NOT NULL,
    fecha_resultados DATE NOT NULL,
    activo           BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---- multi-cartera --------------------------------------------------------
-- un usuario pasa de 1 cartera a: la principal + una temporal por evento tipo 1
ALTER TABLE cartera DROP CONSTRAINT IF EXISTS cartera_usuario_id_key;
ALTER TABLE cartera ADD COLUMN IF NOT EXISTS tipo      TEXT NOT NULL DEFAULT 'principal'
                       CHECK (tipo IN ('principal','evento'));
ALTER TABLE cartera ADD COLUMN IF NOT EXISTS evento_id BIGINT REFERENCES evento(id) ON DELETE CASCADE;

-- una sola principal por usuario; una sola cartera por evento por usuario
CREATE UNIQUE INDEX IF NOT EXISTS cartera_principal_uniq ON cartera (usuario_id) WHERE tipo = 'principal';
CREATE UNIQUE INDEX IF NOT EXISTS cartera_evento_uniq    ON cartera (usuario_id, evento_id) WHERE tipo = 'evento';

-- ---- participación en eventos ---------------------------------------------
CREATE TABLE IF NOT EXISTS evento_participacion (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    evento_id      BIGINT NOT NULL REFERENCES evento(id) ON DELETE CASCADE,
    usuario_id     BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    cartera_id     BIGINT REFERENCES cartera(id) ON DELETE SET NULL,  -- tipo 1
    inscrito_en    TIMESTAMPTZ NOT NULL DEFAULT now(),
    puntaje_final  NUMERIC(18,4),
    posicion_final INT,
    premiado       BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (evento_id, usuario_id)
);
