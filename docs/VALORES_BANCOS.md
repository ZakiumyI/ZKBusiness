# Valores de los bancos (Fase 2)

Los bancos reportan bajo un régimen contable distinto (no IFRS corporativo), así
que tienen su propia fuente, indicadores y presentación.

## Fuente de datos
**API CMF Bancos** (https://api.cmfchile.cl) — JSON/XML, requiere **API Key gratuita**.
Recursos útiles: Estado de Resultados, Estado de Situación (balance), Indicadores.
Periodicidad **mensual** (los estados corporativos eran trimestrales).

Ventaja: es API estructurada, no PDF/XBRL. Mucho más fácil que la ingesta corporativa.

## Etapas
1. **Catálogo de indicadores** (`packages/catalogo/indicadores_bancos.json`) — HECHO.
   Define colocaciones, depósitos, margen de interés, morosidad, ROE, eficiencia, Basilea, etc.
2. **Worker de ingesta** (`bancos.py`): por cada banco, llama la API CMF Bancos con
   su **código de institución (SBIF)**, trae balance + resultados + indicadores del mes,
   y los inserta. Necesita: API key + mapear el código SBIF de cada banco.
3. **UI de ficha bancaria**: cuando `empresa.tiene_bloque_bancario`, la ficha muestra
   los indicadores bancarios en vez de los corporativos.

## Los 4 bancos IPSA
Banco de Chile, BCI, Itaú Chile, Santander-Chile. Cada uno tiene un código de
institución en la CMF; hay que obtenerlo del listado de instituciones de la API
(no lo inventamos).

## Pendiente para construir la Etapa 2
- Registrar la API Key en https://api.cmfchile.cl y ponerla en el entorno.
- Confirmar los nombres reales de los campos en la respuesta de la API (los
  `fuente_cmf` del catálogo son tentativos) — se ajustan viendo una respuesta real.
- Mapear código SBIF ↔ RUT de los 4 bancos.
