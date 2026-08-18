-- ============================================================================
-- ZKBusiness — CATÁLOGO DE MISIONES  (editable · idempotente · re-ejecutable)
-- ============================================================================
-- Este es el ÚNICO lugar donde defines misiones. Para AGREGAR una misión:
--   1. Copia una línea del bloque que corresponda.
--   2. Cambia la `clave` (debe ser única), título, métrica, objetivo, recompensa.
--   3. Re-ejecuta este archivo:
--        psql "postgresql://zkb:zkb@localhost:5432/zkb" -f infra/misiones_catalogo.sql
--   (Re-ejecutar es seguro: ON CONFLICT actualiza las existentes y agrega las nuevas.)
--
-- Para LANZAR UNA TEMPORADA (misiones-tarjeta): mira el bloque PLANTILLA al final.
-- Para RETIRAR una misión sin borrar el progreso: pon su `activa` en false.
--
-- ── MÉTRICAS disponibles (qué mide la misión) ──────────────────────────────
--   lecturas            nº de noticias leídas
--   conexiones          nº de días conectado
--   ventas              nº de ventas realizadas
--   ventas_ganadoras    nº de ventas con ganancia
--   compras             nº de compras realizadas
--   compra_maxima       monto ($) de la compra más grande
--   empresas_distintas  empresas distintas en cartera (ahora)
--   sectores_distintos  sectores distintos en cartera (ahora)
--   valor_activos       valor de mercado ($) de la cartera (ahora)
--
-- ── VENTANA (desde cuándo cuenta la métrica) ───────────────────────────────
--   total       histórico completo            (para fijas)
--   semana      reinicia el lunes a las 02:00 (para semanales)
--   temporada   desde `inicio` de la misión   (para temporales)
--
-- ── TIPO ───────────────────────────────────────────────────────────────────
--   fija        logro permanente (van con pestañas por `categoria`)
--   semanal     se reinician cada semana
--   temporal    tarjetas de temporada (usan `inicio`/`fin`)
-- ============================================================================

INSERT INTO mision
  (clave, titulo, descripcion, tipo, categoria, metrica, objetivo, recompensa_exp, ventana, inicio, fin, activa, orden)
VALUES
  -- ===== SEMANALES (reinician lunes 02:00) =================================
  ('sem_lecturas',    'Al día',         'Lee 5 noticias esta semana.',            'semanal', NULL, 'lecturas',    5,  15, 'semana', NULL, NULL, true, 20),
  ('sem_operaciones', 'Semana activa',  'Realiza 3 compras esta semana.',         'semanal', NULL, 'compras',     3,  20, 'semana', NULL, NULL, true, 21),
  ('sem_constancia',  'Constancia',     'Conéctate 5 días esta semana.',          'semanal', NULL, 'conexiones',  5,  15, 'semana', NULL, NULL, true, 22),

  -- ===== LOGROS · Operaciones =============================================
  ('primera_compra',  'Primeros pasos', 'Realiza tu primera compra.',             'fija', 'Operaciones', 'compras',          1,       20, 'total', NULL, NULL, true, 1),
  ('primera_venta',   'Cierra el ciclo','Vende una posición por primera vez.',    'fija', 'Operaciones', 'ventas',           1,       20, 'total', NULL, NULL, true, 2),
  ('gran_inversion',  'Gran inversión', 'Haz una compra de más de $1.000.000.',   'fija', 'Operaciones', 'compra_maxima',    1000000, 40, 'total', NULL, NULL, true, 3),
  ('buen_ojo',        'Buen ojo',       'Consigue 3 ventas ganadoras.',           'fija', 'Operaciones', 'ventas_ganadoras', 3,       50, 'total', NULL, NULL, true, 4),

  -- ===== LOGROS · Cartera =================================================
  ('diversifica',     'Diversifica',    'Mantén 3 empresas distintas en cartera.','fija', 'Cartera', 'empresas_distintas', 3,        40, 'total', NULL, NULL, true, 10),
  ('multisector',     'Multisector',    'Mantén 3 sectores distintos en cartera.','fija', 'Cartera', 'sectores_distintos', 3,        60, 'total', NULL, NULL, true, 11),
  ('cartera_solida',  'Cartera sólida', 'Alcanza $12.000.000 en activos.',        'fija', 'Cartera', 'valor_activos',      12000000, 50, 'total', NULL, NULL, true, 12),

  -- ===== LOGROS · Aprendizaje =============================================
  ('lector',          'Bien informado', 'Lee 10 noticias.',                       'fija', 'Aprendizaje', 'lecturas', 10, 30, 'total', NULL, NULL, true, 20)

ON CONFLICT (clave) DO UPDATE SET
  titulo = EXCLUDED.titulo, descripcion = EXCLUDED.descripcion, tipo = EXCLUDED.tipo,
  categoria = EXCLUDED.categoria, metrica = EXCLUDED.metrica, objetivo = EXCLUDED.objetivo,
  recompensa_exp = EXCLUDED.recompensa_exp, ventana = EXCLUDED.ventana,
  inicio = EXCLUDED.inicio, fin = EXCLUDED.fin, activa = EXCLUDED.activa, orden = EXCLUDED.orden;


-- ============================================================================
-- PLANTILLA DE TEMPORADA  (misiones-tarjeta con scroll horizontal)
-- ----------------------------------------------------------------------------
-- Descomenta este bloque, ajusta fechas y misiones, y re-ejecuta el archivo.
-- Todas comparten inicio/fin y tipo 'temporal'. Aparecen como tarjetas arriba
-- mientras hoy esté dentro del rango; al pasar `fin`, desaparecen solas.
-- (Para cerrar una temporada antes de tiempo, pon activa=false o cambia `fin`.)
-- ============================================================================
-- INSERT INTO mision
--   (clave, titulo, descripcion, tipo, categoria, metrica, objetivo, recompensa_exp, ventana, inicio, fin, activa, orden)
-- VALUES
--   ('t2608_ganador', 'Cazador de agosto', 'Consigue 5 ventas ganadoras este mes.', 'temporal', 'Temporada', 'ventas_ganadoras', 5,  100, 'temporada', '2026-08-01', '2026-08-31', true, 1),
--   ('t2608_lector',  'Agosto informado',  'Lee 30 noticias este mes.',             'temporal', 'Temporada', 'lecturas',         30, 80,  'temporada', '2026-08-01', '2026-08-31', true, 2),
--   ('t2608_activo',  'Trader de agosto',  'Realiza 15 compras este mes.',          'temporal', 'Temporada', 'compras',          15, 90,  'temporada', '2026-08-01', '2026-08-31', true, 3)
-- ON CONFLICT (clave) DO UPDATE SET
--   titulo = EXCLUDED.titulo, descripcion = EXCLUDED.descripcion, tipo = EXCLUDED.tipo,
--   categoria = EXCLUDED.categoria, metrica = EXCLUDED.metrica, objetivo = EXCLUDED.objetivo,
--   recompensa_exp = EXCLUDED.recompensa_exp, ventana = EXCLUDED.ventana,
--   inicio = EXCLUDED.inicio, fin = EXCLUDED.fin, activa = EXCLUDED.activa, orden = EXCLUDED.orden;
