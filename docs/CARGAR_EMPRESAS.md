# Cargar todo el universo de empresas chilenas

## Alcance realista
"Todas las empresas de Chile" = las que **cotizan en la Bolsa de Santiago** (las
privadas no tienen precio). De esas, solo son útiles las que tienen datos en
Yahoo. Recomendado: apuntar al **universo líquido** (~100-150), no a la cola
larga sin datos.

## Estructura
`empresas.py` ahora usa tuplas de 4: `(nombre, sector, ticker_yahoo, activo)`.
- `activo=True`  -> tiene cotización utilizable; se transa e ingesta.
- `activo=False` -> listada pero sin datos fiables; se muestra, no se transa.
- Vistas nuevas: `ACTIVOS`, `RUTS_ACTIVOS` (usa esta última en precios.py/ingesta.py).

## Flujo para ampliar
1. Saca la lista de nemotécnicos de acciones de la Bolsa de Santiago
   (https://www.bolsadesantiago.com) y ponla en `candidatos.txt` (uno por línea).
2. Corre el validador:
   ```bash
   python3 scripts/descubrir_empresas.py candidatos.txt
   ```
   Genera `catalogo_descubierto.csv` diciendo cuáles tienen datos (activo).
3. Para cada activa nueva, saca su **RUT y sector** de la ficha del emisor en la
   CMF (Registro de Emisores de Valores). No se auto-resuelve: la CMF va por RUT
   y la Bolsa por nemotécnico, y no queremos inventar RUTs.
4. Agrega las filas a `EMPRESAS` en `empresas.py` con `activo=True`.
5. En `precios.py` / `ingesta.py`, itera `RUTS_ACTIVOS` en vez de `RUTS` para no
   gastar llamadas en empresas sin cotización.

## Advertencias
- **Yahoo es el límite**: muchas chilenas chicas no están o traen huecos. Vas a
  quedar con ~80-150 usables, no 300.
- **Carga**: con 5x más empresas, la ingesta tarda más y Yahoo puede throttlear
  (el script ya pausa 0.7s entre llamadas; sube `PAUSA` si te bloquean).
- **Estados CMF**: las empresas chicas tienen formatos menos estándar; el parser
  fallará más seguido en ellas (no rompe nada, solo quedan sin indicadores).
