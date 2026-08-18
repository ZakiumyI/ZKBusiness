-- ============================================================================
-- ZKBusiness — Predicciones de eventos (T2 Adivinación / T3 Predicción)
-- ============================================================================
-- Una predicción por usuario por evento. `datos` (JSONB) guarda la forma según
-- el tipo:
--   T2: { "orden": [ { "empresaId": "5", "unidad": "%"|"$", "valor": 3.5,
--                       "direccion": "sube"|"baja"|"mantiene" }, ... ] }
--       (el orden del arreglo ES el ranking: índice 0 = la que más sube)
--   T3: { "empresas": { "5": { "activos": "sube", "utilidad": "baja" } } }
-- ============================================================================
CREATE TABLE IF NOT EXISTS evento_prediccion (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    evento_id      BIGINT NOT NULL REFERENCES evento(id) ON DELETE CASCADE,
    usuario_id     BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    datos          JSONB NOT NULL DEFAULT '{}',
    puntaje        NUMERIC(18,4),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (evento_id, usuario_id)
);
