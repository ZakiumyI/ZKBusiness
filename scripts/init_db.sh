#!/usr/bin/env bash
# ============================================================================
# ZKBusiness — Inicialización de la base de datos de PRODUCCIÓN
# ----------------------------------------------------------------------------
# Crea todas las tablas en orden de dependencias y siembra el catálogo
# (empresas, misiones, íconos). NO crea usuarios de prueba.
#
# Uso:
#   DATABASE_URL="postgresql://zkb:PASS@localhost:5432/zkb" bash scripts/init_db.sh
#
# Requiere: psql, python3 (con psycopg2), y los archivos del repo.
# Ejecutar desde la raíz del proyecto.
# ============================================================================
set -euo pipefail

: "${DATABASE_URL:?Debes exportar DATABASE_URL antes de correr este script}"

INFRA="infra"
echo "==> Aplicando schemas en orden de dependencias..."

# Orden calculado por dependencias (REFERENCES). Los ALTER van tras su tabla base.
SCHEMAS=(
  # 1) núcleo: empresas, conceptos, reportes
  schema_zkb.sql
  # 2) usuarios y cuentas (usuario, follows)
  schema_cuentas.sql
  # 3) columnas de perfil sobre usuario
  schema_perfil.sql
  schema_usuario_perfil.sql
  schema_verificacion.sql
  # 4) datos de mercado (dependen de empresa)
  schema_precios.sql
  schema_dividendos.sql
  schema_bancos.sql
  schema_indicador_banco.sql
  # 5) juego (cartera, posicion, transaccion)
  schema_juego.sql
  schema_cartera_dividendos.sql
  # 6) noticias (dependen de empresa, usuario)
  schema_noticias.sql
  schema_noticia_imagen.sql
  schema_noticias_macro.sql
  schema_carpetas.sql
  # 7) puntaje / gamificación base
  schema_puntaje.sql
  # 8) eventos y predicciones (dependen de cartera, usuario)
  schema_eventos.sql
  schema_prediccion.sql
  # 9) impulsos
  schema_impulsos.sql
  # 10) misiones (mision, mision_progreso) + extensiones
  schema_misiones.sql
  schema_misiones_categoria.sql
  schema_misiones_canjear.sql
  schema_misiones_v2.sql
)

for s in "${SCHEMAS[@]}"; do
  if [ -f "$INFRA/$s" ]; then
    echo "    -> $s"
    psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$INFRA/$s"
  else
    echo "    !! FALTA $INFRA/$s (lo salto)"
  fi
done

echo "==> Schemas aplicados."
echo ""
echo "==> Sembrando catálogo (empresas)..."
PYTHONPATH=packages/catalogo python3 services/ingesta/sembrar_empresas.py --dsn "$DATABASE_URL"

echo "==> Sembrando misiones..."
python3 services/ingesta/cargar_misiones.py --dsn "$DATABASE_URL"

echo ""
echo "============================================================"
echo " Base inicializada. Siguiente paso: correr la ingesta de"
echo " datos (precios, estados, bancos) y crear el evento de"
echo " apertura. Ver docs/DEPLOY.md."
echo "============================================================"
