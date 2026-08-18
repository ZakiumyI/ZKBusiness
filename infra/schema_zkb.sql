-- ============================================================================
-- ZKBusiness — Esquema canónico (PostgreSQL)
-- ============================================================================
-- Modelo de HECHOS: cada cifra del XBRL es un hecho inmutable, no una columna.
-- Los indicadores (ROE, márgenes, etc.) NO se guardan: se calculan desde estos
-- hechos con el catálogo compartido (catalogo_zkb.json). Ver capas en el JSON.
--
-- Decisiones ya tomadas que este esquema encoda:
--   * Tabla de hechos flexible (empresa × período × concepto × valor).
--   * Procedencia por hecho: 'reportado' vs 'reconstruido' (subtotales derivados).
--   * Arquetipo por empresa (bloque bancario, presentación del resultado),
--     detectado en la ingesta, para decidir aplicabilidad de ratios.
--   * Período con periodicidad anual/trimestral y tipo instant/duration.
--
-- Fuera de alcance aquí (esquemas separados, más adelante):
--   precios de mercado (Fase 2) y simulador de billetera / rankings.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Catálogo de conceptos (se SIEMBRA desde catalogo_zkb.json vía el loader).
-- Guarda la metadata; las fórmulas/LaTeX viven en el JSON, aquí basta la clave
-- y su categoría para poder referenciarla desde los hechos.
-- ----------------------------------------------------------------------------
CREATE TABLE concepto (
    clave        TEXT PRIMARY KEY,                       -- ej. 'activos_totales'
    nombre       TEXT NOT NULL,
    categoria    TEXT NOT NULL CHECK (categoria IN ('primitivo','subtotal','indicador')),
    estado       TEXT CHECK (estado IN ('balance','resultados','flujos')),
    periodo_tipo TEXT CHECK (periodo_tipo IN ('instant','duration')),
    familia      TEXT,                                   -- solo indicadores
    dependencia  TEXT CHECK (dependencia IN ('fundamental','precio'))
);

COMMENT ON TABLE concepto IS 'Sembrada desde catalogo_zkb.json. Solo primitivo/subtotal reciben hechos; indicador se calcula.';

-- ----------------------------------------------------------------------------
-- Empresa. Los flags de arquetipo se DETECTAN en la ingesta (no se cargan a mano):
--   tiene_bloque_bancario  <- presencia de tags cl-hb
--   presentacion_resultado <- 'funcion' si hay GrossProfit, si no 'naturaleza'
-- ----------------------------------------------------------------------------
CREATE TABLE empresa (
    id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    rut                    INTEGER NOT NULL,             -- sin dígito verificador
    dv                     CHAR(1) NOT NULL,             -- dígito verificador
    razon_social           TEXT NOT NULL,
    sector                 TEXT,                          -- clasificación sectorial (para pares)
    tiene_bloque_bancario  BOOLEAN NOT NULL DEFAULT FALSE,
    presentacion_resultado TEXT NOT NULL DEFAULT 'funcion'
                             CHECK (presentacion_resultado IN ('funcion','naturaleza')),
    creado_en              TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (rut)
);

-- ----------------------------------------------------------------------------
-- Reporte = una presentación de EEFF de una empresa a una fecha de cierre.
-- Un XBRL descargado del portal CMF corresponde a un reporte.
-- fecha_reporte permite manejar re-expresiones: si un cierre se restatea en una
-- presentación posterior, entra otro reporte con fecha_reporte mayor y las
-- consultas se quedan con el más reciente por (empresa, fecha_cierre).
-- ----------------------------------------------------------------------------
CREATE TABLE reporte (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id    BIGINT NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    fecha_cierre  DATE NOT NULL,                          -- ej. 2024-12-31
    anio          SMALLINT NOT NULL,
    trimestre     SMALLINT NOT NULL CHECK (trimestre BETWEEN 1 AND 4),
    periodicidad  TEXT NOT NULL CHECK (periodicidad IN ('anual','trimestral')),
    fecha_reporte DATE,                                   -- cuándo se presentó/publicó
    archivo_fuente TEXT,                                  -- nombre del XBRL de origen
    ingestado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (empresa_id, fecha_cierre, periodicidad, fecha_reporte)
);

CREATE INDEX idx_reporte_empresa_cierre ON reporte (empresa_id, fecha_cierre DESC);

-- ----------------------------------------------------------------------------
-- HECHO: una cifra. El corazón del modelo.
--   valor       en la unidad reportada (pesos; el XBRL viene en pesos).
--   procedencia 'reportado' (tag directo) o 'reconstruido' (subtotal derivado).
--   qname_origen el tag XBRL exacto del que salió (o NULL si reconstruido).
--   periodo_tipo instant (saldo) o duration (flujo del período).
-- Solo se insertan hechos de conceptos primitivo/subtotal.
-- ----------------------------------------------------------------------------
CREATE TABLE hecho (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reporte_id    BIGINT NOT NULL REFERENCES reporte(id) ON DELETE CASCADE,
    concepto      TEXT   NOT NULL REFERENCES concepto(clave),
    valor         NUMERIC(30,6) NOT NULL,
    moneda        TEXT NOT NULL DEFAULT 'CLP',
    procedencia   TEXT NOT NULL CHECK (procedencia IN ('reportado','reconstruido')),
    qname_origen  TEXT,                                   -- tag XBRL (si reportado)
    periodo_tipo  TEXT NOT NULL CHECK (periodo_tipo IN ('instant','duration')),
    fecha_inicio  DATE,                                   -- solo duration
    fecha_fin     DATE NOT NULL,                          -- = fecha del saldo (instant)
    UNIQUE (reporte_id, concepto)
);

CREATE INDEX idx_hecho_reporte  ON hecho (reporte_id);
CREATE INDEX idx_hecho_concepto ON hecho (concepto);

COMMENT ON COLUMN hecho.procedencia IS 'reportado = tag XBRL directo; reconstruido = subtotal derivado por fórmula. Se muestra en el modal.';

-- ----------------------------------------------------------------------------
-- Staging opcional: todos los hechos crudos del XBRL antes de mapear, para
-- alimentar el método por frecuencia y auditar qué qnames aparecen.
-- ----------------------------------------------------------------------------
CREATE TABLE hecho_crudo (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reporte_id   BIGINT NOT NULL REFERENCES reporte(id) ON DELETE CASCADE,
    qname        TEXT NOT NULL,
    valor        TEXT,                                    -- crudo, sin castear
    context_ref  TEXT,
    unit_ref     TEXT,
    dimensional  BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_fin    DATE
);

CREATE INDEX idx_hecho_crudo_qname ON hecho_crudo (qname);

-- ----------------------------------------------------------------------------
-- Vista de conveniencia: último reporte por empresa y fecha de cierre
-- (resuelve re-expresiones quedándose con el fecha_reporte más reciente).
-- ----------------------------------------------------------------------------
CREATE VIEW reporte_vigente AS
SELECT DISTINCT ON (empresa_id, fecha_cierre)
       *
FROM   reporte
ORDER  BY empresa_id, fecha_cierre, fecha_reporte DESC NULLS LAST, ingestado_en DESC;
