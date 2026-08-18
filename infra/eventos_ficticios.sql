-- ============================================================================
-- ZKBusiness — Eventos FICTICIOS para probar (fechas alrededor de hoy)
-- ============================================================================
-- Cubren los tres tipos y varios estados del ciclo de vida, para ver las
-- pestañas y la vista de evento funcionando ya. Idempotente. Bórralos cuando
-- quieras con: DELETE FROM evento WHERE clave LIKE 'demo_%';
-- ============================================================================

INSERT INTO evento
  (clave, tipo, nombre, descripcion, historia, config, fecha_inicio, fecha_cierre, fecha_resultados, activo)
VALUES
  -- T1 EN CURSO — se puede operar (inicio pasado, cierre futuro)
  ('demo_t1_encurso', 1, 'Evento Temporada de Inversión',
   'Haz crecer tu capital más que nadie antes del cierre.',
   'Eres un joven empresario con capital fresco y un auspiciador que te recarga cada semana. Tienes hasta el cierre para demostrar que mueves la plata mejor que el resto. ¡A operar!',
   '{"monto_inicial": 5000000, "aporte_semanal": 500000, "acciones": [ { "rut": 91297000, "cantidad": 100 } ]}',
   CURRENT_DATE - 2, CURRENT_DATE + 12, CURRENT_DATE + 14, true),

  -- T2 EN CURSO — fecha objetivo = cierre (visible)
  ('demo_t2_encurso', 2, 'Evento Temporada de Adivinación',
   'Ordena las empresas según cuánto subirán o bajarán a la fecha objetivo.',
   'El mercado se mueve y tú crees tener el ojo. Ordena las empresas de la que más sube a la que más baja, y afina cuánto crees que variará cada una. Se comparará contra la fecha objetivo.',
   '{"empresas": [91297000, 90690000, 93007000, 90749000], "con_magnitud": true}',
   CURRENT_DATE - 1, CURRENT_DATE + 6, CURRENT_DATE + 7, true),

  -- T3 EN CURSO — predicción de indicadores
  ('demo_t3_encurso', 3, 'Evento Temporada de Predicción',
   'Adivina si los indicadores suben o bajan antes de que salgan los estados.',
   'Los estados financieros están por publicarse. Ponte en analista: para cada empresa, ¿sube o baja cada indicador? Registra tu predicción antes de conocer las cifras.',
   '{"empresas": [91297000, 90690000], "indicadores": ["activos", "utilidad", "patrimonio"]}',
   CURRENT_DATE, CURRENT_DATE + 11, CURRENT_DATE + 14, true),

  -- T1 PRÓXIMO — aún no empieza
  ('demo_t1_proximo', 1, 'Evento Temporada de Inversión',
   'Prepárate: pronto arranca una nueva temporada de inversión.',
   'Se viene una nueva temporada. Afila tu estrategia.',
   '{"monto_inicial": 3000000, "aporte_semanal": 0, "acciones": []}',
   CURRENT_DATE + 5, CURRENT_DATE + 20, CURRENT_DATE + 22, true),

  -- T2 CERRADO — esperando resultados (cierre pasado, resultados futuro)
  ('demo_t2_cerrado', 2, 'Evento Temporada de Adivinación',
   'Participación cerrada. Calculando resultados.',
   'La fecha objetivo ya pasó. Estamos comparando tus predicciones con lo que realmente ocurrió.',
   '{"empresas": [91297000, 90690000, 93007000], "con_magnitud": true}',
   CURRENT_DATE - 8, CURRENT_DATE - 1, CURRENT_DATE + 2, true)

ON CONFLICT (clave) DO UPDATE SET
  tipo = EXCLUDED.tipo, nombre = EXCLUDED.nombre, descripcion = EXCLUDED.descripcion,
  historia = EXCLUDED.historia, config = EXCLUDED.config,
  fecha_inicio = EXCLUDED.fecha_inicio, fecha_cierre = EXCLUDED.fecha_cierre,
  fecha_resultados = EXCLUDED.fecha_resultados, activo = EXCLUDED.activo;
