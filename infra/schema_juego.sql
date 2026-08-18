-- ============================================================================
-- ZKBusiness — Esquema del juego (simulador de cartera)
-- ============================================================================
-- Se aplica después de schema_zkb.sql, schema_cuentas.sql y schema_precios.sql.
-- Simulador didáctico: se opera al último cierre y se valoriza a mercado.
-- ============================================================================

CREATE TABLE cartera (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id      BIGINT NOT NULL UNIQUE REFERENCES usuario(id) ON DELETE CASCADE,
    modo            TEXT NOT NULL CHECK (modo IN ('inicial', 'inicial_mensual')),
    capital_inicial NUMERIC(18,2) NOT NULL,
    aporte_mensual  NUMERIC(18,2) NOT NULL DEFAULT 0,
    efectivo        NUMERIC(18,2) NOT NULL,   -- caja disponible
    aportado        NUMERIC(18,2) NOT NULL,   -- capital total puesto (para P&L)
    inicio          DATE NOT NULL DEFAULT current_date,
    ultimo_aporte   DATE NOT NULL DEFAULT current_date,  -- hasta cuándo se acreditó el aporte mensual
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Posición agregada por empresa (se deriva de las transacciones, pero se
-- mantiene materializada para valorizar rápido). costo_total = costo promedio.
CREATE TABLE posicion (
    cartera_id  BIGINT NOT NULL REFERENCES cartera(id) ON DELETE CASCADE,
    empresa_id  BIGINT NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    cantidad    NUMERIC(18,4) NOT NULL DEFAULT 0,
    costo_total NUMERIC(18,2) NOT NULL DEFAULT 0,
    PRIMARY KEY (cartera_id, empresa_id)
);

-- Bitácora inmutable de operaciones.
CREATE TABLE transaccion (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cartera_id  BIGINT NOT NULL REFERENCES cartera(id) ON DELETE CASCADE,
    empresa_id  BIGINT NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    tipo        TEXT NOT NULL CHECK (tipo IN ('compra', 'venta')),
    cantidad    NUMERIC(18,4) NOT NULL,
    precio      NUMERIC(18,4) NOT NULL,   -- cierre usado
    monto       NUMERIC(18,2) NOT NULL,   -- cantidad * precio
    fecha       DATE NOT NULL DEFAULT current_date,
    creado_en   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_posicion_cartera    ON posicion (cartera_id);
CREATE INDEX idx_transaccion_cartera ON transaccion (cartera_id, id DESC);
