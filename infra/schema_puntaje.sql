-- ============================================================================
-- ZKBusiness — Puntaje INVERSIÓN
-- ============================================================================
-- Se aplica después de schema_cuentas.sql (usa usuario).
-- evento_puntaje: bitácora de cada suma/resta (venta, conexión, lectura).
-- puntaje_diario: snapshot por día -> permite graficar la evolución.
-- ============================================================================

CREATE TABLE evento_puntaje (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    tipo       TEXT NOT NULL CHECK (tipo IN ('conexion','lectura','venta')),
    puntos     NUMERIC(12,4) NOT NULL,
    detalle    TEXT,
    fecha      DATE NOT NULL DEFAULT current_date,
    creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_evento_puntaje_user ON evento_puntaje (usuario_id, fecha);

CREATE TABLE puntaje_diario (
    usuario_id      BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    fecha           DATE NOT NULL,
    puntos          NUMERIC(12,4) NOT NULL,
    rendimiento_pct NUMERIC(10,6),
    PRIMARY KEY (usuario_id, fecha)
);
