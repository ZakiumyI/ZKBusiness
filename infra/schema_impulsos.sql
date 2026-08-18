-- ============================================================================
-- ZKBusiness — IMPULSOS (minijuego permanente diario)
-- ============================================================================
-- Cada día una empresa al azar con un precio de referencia. El jugador apuesta
-- SUBE o BAJA con su moneda IMPULSOS. Al día siguiente, cuando hay un nuevo
-- cierre, se resuelve: acierto = +100% de lo apostado, error = pierde lo
-- apostado, sin cambio = recupera lo apostado.
-- ============================================================================

-- saldo de moneda IMPULSOS por usuario (arranca en 1000)
CREATE TABLE IF NOT EXISTS impulso_saldo (
    usuario_id BIGINT PRIMARY KEY REFERENCES usuario(id) ON DELETE CASCADE,
    saldo      NUMERIC(18,2) NOT NULL DEFAULT 1000
);

-- una ronda por día: la empresa del día y su precio de referencia
CREATE TABLE IF NOT EXISTS impulso_ronda (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fecha            DATE NOT NULL UNIQUE,
    empresa_id       BIGINT NOT NULL REFERENCES empresa(id),
    precio_ref       NUMERIC(18,4) NOT NULL,
    precio_resultado NUMERIC(18,4),
    resultado        TEXT CHECK (resultado IN ('sube','baja','igual')),
    estado           TEXT NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta','resuelta')),
    creada_en        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- apuesta de un usuario en una ronda (una por ronda)
CREATE TABLE IF NOT EXISTS impulso_apuesta (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ronda_id   BIGINT NOT NULL REFERENCES impulso_ronda(id) ON DELETE CASCADE,
    usuario_id BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    direccion  TEXT NOT NULL CHECK (direccion IN ('sube','baja')),
    monto      NUMERIC(18,2) NOT NULL,
    resuelta   BOOLEAN NOT NULL DEFAULT false,
    pago       NUMERIC(18,2),
    creada_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (ronda_id, usuario_id)
);

-- máximo histórico alcanzado + marcador del último bono semanal
ALTER TABLE impulso_saldo ADD COLUMN IF NOT EXISTS maximo      NUMERIC(18,2) NOT NULL DEFAULT 1000;
ALTER TABLE impulso_saldo ADD COLUMN IF NOT EXISTS ultimo_bono DATE;

-- registro del saldo en el tiempo (para el gráfico de progreso)
CREATE TABLE IF NOT EXISTS impulso_movimiento (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    momento    TIMESTAMPTZ NOT NULL DEFAULT now(),
    saldo      NUMERIC(18,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS impulso_mov_usuario_idx ON impulso_movimiento (usuario_id, momento);
