-- ============================================================================
-- ZKBusiness — Motor de misiones (Fase B)
-- ============================================================================
-- Misiones fijas / semanales / temporales. Otorgan EXP (INVERSOR) al cumplirse.
-- Las definiciones viven en `mision` (agrega temporales con un INSERT, sin
-- redeploy); el progreso por usuario en `mision_progreso`.
-- ============================================================================

-- las misiones otorgan EXP como eventos de tipo 'mision': ampliar el CHECK
ALTER TABLE evento_puntaje DROP CONSTRAINT IF EXISTS evento_puntaje_tipo_check;
ALTER TABLE evento_puntaje ADD CONSTRAINT evento_puntaje_tipo_check
  CHECK (tipo IN ('conexion','lectura','venta','mision'));

CREATE TABLE mision (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    clave          TEXT UNIQUE NOT NULL,
    titulo         TEXT NOT NULL,
    descripcion    TEXT,
    tipo           TEXT NOT NULL CHECK (tipo IN ('fija','semanal','temporal')),
    metrica        TEXT NOT NULL,   -- lecturas|conexiones|ventas|ventas_ganadoras|compras|compra_maxima|empresas_distintas|sectores_distintos|valor_activos
    objetivo       NUMERIC(18,2) NOT NULL,
    recompensa_exp NUMERIC(10,2) NOT NULL,
    ventana        TEXT NOT NULL DEFAULT 'total' CHECK (ventana IN ('total','semana','temporada')),
    inicio         DATE,            -- sólo temporales
    fin            DATE,            -- sólo temporales
    activa         BOOLEAN NOT NULL DEFAULT TRUE,
    orden          INT NOT NULL DEFAULT 0
);

CREATE TABLE mision_progreso (
    usuario_id    BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    mision_id     BIGINT NOT NULL REFERENCES mision(id) ON DELETE CASCADE,
    periodo       TEXT NOT NULL DEFAULT '',   -- '' para fija/temporal; 'YYYY-Www' para semanal
    completada    BOOLEAN NOT NULL DEFAULT FALSE,
    completada_en TIMESTAMPTZ,
    PRIMARY KEY (usuario_id, mision_id, periodo)
);

-- ---- set inicial ----------------------------------------------------------
INSERT INTO mision (clave, titulo, descripcion, tipo, metrica, objetivo, recompensa_exp, ventana, orden) VALUES
  -- fijas
  ('primera_compra',  'Primeros pasos',   'Realiza tu primera compra.',                 'fija', 'compras',            1,       20, 'total', 1),
  ('primera_venta',   'Cierra el ciclo',  'Vende una posición por primera vez.',        'fija', 'ventas',             1,       20, 'total', 2),
  ('lector',          'Bien informado',   'Lee 10 noticias.',                           'fija', 'lecturas',           10,      30, 'total', 3),
  ('diversifica',     'Diversifica',      'Mantén 3 empresas distintas en cartera.',    'fija', 'empresas_distintas', 3,       40, 'total', 4),
  ('gran_inversion',  'Gran inversión',   'Haz una compra de más de $1.000.000.',       'fija', 'compra_maxima',      1000000, 40, 'total', 5),
  ('buen_ojo',        'Buen ojo',         'Consigue 3 ventas ganadoras.',               'fija', 'ventas_ganadoras',   3,       50, 'total', 6),
  ('multisector',     'Multisector',      'Mantén 3 sectores distintos en cartera.',    'fija', 'sectores_distintos', 3,       60, 'total', 7),
  ('cartera_solida',  'Cartera sólida',   'Alcanza $12.000.000 en activos.',            'fija', 'valor_activos',      12000000,50, 'total', 8),
  -- semanales
  ('sem_lecturas',    'Al día',           'Lee 5 noticias esta semana.',                'semanal', 'lecturas',        5,       15, 'semana', 20),
  ('sem_operaciones', 'Semana activa',    'Realiza 3 compras esta semana.',             'semanal', 'compras',         3,       20, 'semana', 21),
  ('sem_constancia',  'Constancia',       'Conéctate 5 días esta semana.',              'semanal', 'conexiones',      5,       15, 'semana', 22);
