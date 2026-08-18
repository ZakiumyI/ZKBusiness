-- ============================================================================
-- ZKBusiness — CATÁLOGO DE EVENTOS  (editable · idempotente · re-ejecutable)
-- ============================================================================
-- Como el de misiones: aquí defines eventos con un INSERT. Re-ejecutar es seguro.
--   psql "postgresql://zkb:zkb@localhost:5432/zkb" -f infra/eventos_catalogo.sql
--
-- ── TIPOS ──────────────────────────────────────────────────────────────────
--   1  Inversión    minijuego de capital (motor de cartera, otra cartera temporal)
--   2  Adivinación  predecir si los precios suben/bajan y cuánto
--   3  Predicción   adivinar la dirección de indicadores antes de los estados
--
-- ── FECHAS ─────────────────────────────────────────────────────────────────
--   fecha_inicio      comienza; se puede participar / operar
--   fecha_cierre      se cierra la participación / operación
--   fecha_resultados  se calculan y reparten los resultados
--
-- ── config (JSONB) — parámetros por tipo ───────────────────────────────────
--   tipo 1: { "monto_inicial": 5000000, "aporte_semanal": 500000,
--             "acciones": [ { "rut": 91297000, "cantidad": 200 } ] }
--   tipo 2: { "empresas": [91297000, 90690000, ...], "con_magnitud": true }
--   tipo 3: { "empresa_rut": 91297000, "indicadores": ["activos","utilidad"] }
--   (los rut se resuelven a empresas al sembrar; edita según tu catálogo)
-- ============================================================================

INSERT INTO evento
  (clave, tipo, nombre, descripcion, historia, config, fecha_inicio, fecha_cierre, fecha_resultados, activo)
VALUES
  -- ===== Evento tipo 1 — Inversión (septiembre) ===========================
  ('inv_sep2026', 1, 'Evento Temporada de Inversión',
   'Haz crecer tu capital más que nadie en septiembre.',
   'Eres un joven empresario con un capital fresco y hambre de mercado. Un fondo te auspicia con un aporte cada semana. Tienes hasta fin de mes para demostrar que sabes mover la plata mejor que el resto. ¡Que comience la temporada!',
   '{"monto_inicial": 5000000, "aporte_semanal": 500000, "acciones": []}',
   '2026-09-01', '2026-09-27', '2026-09-29', true),

  -- ===== Evento tipo 3 — Predicción (estados Q2 2027) =====================
  -- La fecha_cierre es tentativa (cuando salga Q2 2027); ajústala cuando sepas.
  ('pred_q2_2027', 3, 'Evento Temporada de Predicción',
   'Adivina la dirección de los indicadores antes de que salgan los estados.',
   'Los estados financieros del segundo trimestre están por publicarse. Ponte en la piel de un analista: ¿subirán o bajarán los activos y las utilidades? Registra tu predicción antes de que se conozcan las cifras.',
   '{"empresa_rut": 91297000, "indicadores": ["activos", "utilidad"]}',
   '2026-08-08', '2027-08-14', '2027-08-17', true),

  -- ===== Evento tipo 1 — Inversión relámpago (un día) =====================
  ('inv_flash_ago', 1, 'Evento Temporada de Inversión',
   'Un día, un capital, un ganador.',
   'Tienes 24 horas y un capital inicial con acciones ya asignadas. Un auspiciador te recarga cada semana. Opera rápido: al final del día se cierra el mercado y se cuenta quién quedó con más capital.',
   '{"monto_inicial": 3000000, "aporte_semanal": 500000, "acciones": [ { "rut": 91297000, "cantidad": 200 } ] }',
   '2026-08-17', '2026-08-17', '2026-08-18', true)

ON CONFLICT (clave) DO UPDATE SET
  tipo = EXCLUDED.tipo, nombre = EXCLUDED.nombre, descripcion = EXCLUDED.descripcion,
  historia = EXCLUDED.historia, config = EXCLUDED.config,
  fecha_inicio = EXCLUDED.fecha_inicio, fecha_cierre = EXCLUDED.fecha_cierre,
  fecha_resultados = EXCLUDED.fecha_resultados, activo = EXCLUDED.activo;
