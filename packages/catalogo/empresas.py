#!/usr/bin/env python3
"""
============================================================================
ZKBusiness — Registro de empresas (fuente única de verdad)
============================================================================
Un solo lugar con los datos de referencia de cada empresa: nombre, sector y
ticker de Yahoo, indexados por RUT (sin dígito verificador).

Lo consumen:
  - loader.py   -> nombre y sector al ingestar el XBRL
  - precios.py  -> ticker de Yahoo para bajar cierres
  - ingesta.py  -> la lista de RUT a recorrer

Si el IPSA cambia (rebalanceo trimestral), se edita SOLO acá.

Para ampliar el universo: corre scripts/descubrir_empresas.py, que valida
tickers contra Yahoo y te dice cuáles agregar con activo=True.

Fuente: investigación IPSA vigente al rebalanceo de marzo 2026 (30 empresas),
con RUT verificados contra fichas de emisores de la CMF.
⚠️  IAM (77274820): reconfirmar el RUT a mano en la CMF antes de producción.
============================================================================
"""

# RUT (sin DV) -> (nombre, sector, ticker_yahoo, activo)
# activo=True  -> tiene cotización utilizable, se puede transar e ingestar
# activo=False -> listada pero sin datos fiables (se muestra, no se transa)
EMPRESAS = {
    61808000: ("Aguas Andinas S.A.",                          "Sanitarias",   "AGUAS-A.SN", True),
    97004000: ("Banco de Chile",                              "Banca",        "CHILE.SN", True),
    97006000: ("Banco de Crédito e Inversiones (BCI)",        "Banca",        "BCI.SN", True),
    97023000: ("Banco Itaú Chile",                            "Banca",        "ITAUCL.SN", True),
    97036000: ("Banco Santander-Chile",                       "Banca",        "BSANTANDER.SN", True),
    91297000: ("CAP S.A.",                                    "Minería",      "CAP.SN", True),
    93834000: ("Cencosud S.A.",                               "Retail",       "CENCOSUD.SN", True),
    76433310: ("Cencosud Shopping S.A.",                      "Inmobiliario", "CENCOMALLS.SN", True),
    96505760: ("Colbún S.A.",                                 "Eléctricas",   "COLBUN.SN", True),
    90413000: ("Compañía Cervecerías Unidas (CCU)",           "Bebidas",      "CCU.SN", True),
    90160000: ("Compañía Sud Americana de Vapores (CSAV)",    "Transporte",   "VAPORES.SN", True),
    91144000: ("Embotelladora Andina S.A.",                   "Bebidas",      "ANDINA-B.SN", True),
    92580000: ("Empresa Nacional de Telecomunicaciones",      "Telecom",      "ENTEL.SN", True),
    90222000: ("Empresas CMPC S.A.",                          "Forestal",     "CMPC.SN", True),
    90690000: ("Empresas Copec S.A.",                         "Energía",      "COPEC.SN", True),
    94271000: ("Enel Américas S.A.",                          "Eléctricas",   "ENELAM.SN", True),
    76536353: ("Enel Chile S.A.",                             "Eléctricas",   "ENELCHILE.SN", True),
    88006900: ("Engie Energía Chile S.A.",                    "Eléctricas",   "ECL.SN", True),
    90749000: ("Falabella S.A.",                              "Retail",       "FALABELLA.SN", True),
    77274820: ("Inversiones Aguas Metropolitanas (IAM)",      "Sanitarias",   "IAM.SN", True),      # ⚠️ verificar RUT
    94139000: ("Inversiones La Construcción (ILC)",           "Financiero",   "ILC.SN", True),
    89862200: ("LATAM Airlines Group S.A.",                   "Aerolíneas",   "LTM.SN", True),
    94627000: ("Parque Arauco S.A.",                          "Inmobiliario", "PARAUCO.SN", True),
    76017019: ("Plaza S.A. (Mallplaza)",                      "Inmobiliario", "MALLPLAZA.SN", True),
    91705000: ("Quiñenco S.A.",                               "Conglomerado", "QUINENCO.SN", True),
    99579730: ("Ripley Corp S.A.",                            "Retail",       "RIPLEY.SN", True),
    96885880: ("Salfacorp S.A.",                              "Construcción", "SALFACORP.SN", True),
    76012676: ("SMU S.A.",                                    "Retail",       "SMU.SN", True),
    93007000: ("Sociedad Química y Minera de Chile (SQM)",    "Minería",      "SQM-B.SN", True),
    90227000: ("Viña Concha y Toro S.A.",                     "Vinos",        "CONCHATORO.SN", True),
    # LOTE 1
    83628100: ("SONDA S.A.",                          "Tecnología",   "SONDA.SN",      True),
    98000100: ("AFP Habitat S.A.",                    "Previsión",    "HABITAT.SN",    True),
    76265736: ("AFP Provida S.A.",                    "Previsión",    "PROVIDA.SN",    True),
    96556310: ("AntarChile S.A.",                     "Conglomerado", "ANTARCHILE.SN", True),
    76196718: ("Sociedad Matriz SAAM S.A.",           "Transporte",   "SMSAAM.SN",     True),
    86963200: ("Forus S.A.",                          "Retail",       "FORUS.SN",      True),
    90310000: ("Gasco S.A.",                          "Energía",      "GASCO.SN",      True),
    96928510: ("Empresas Lipigas S.A.",               "Energía",      "LIPIGAS.SN",    True),
    76411321: ("Compañía General de Electricidad",    "Eléctricas",   "CGE.SN",        True),
    93281000: ("Coca-Cola Embonor S.A.",              "Bebidas",      "EMBONOR-B.SN",  True),
    76455830: ("Watt's S.A.",                         "Alimentos",    "WATTS.SN",      True),
    91550000: ("Empresas Iansa S.A.",                 "Alimentos",    "IANSA.SN",      True),
    # LOTE 2
    92434000: ("Besalco S.A.",                         "Construcción", "BESALCO.SN",    True),
    76488180: ("Paz Corp S.A.",                        "Inmobiliario", "PAZ.SN",        True),
    94840000: ("Socovesa S.A.",                        "Inmobiliario", "SOCOVESA.SN",   True),
    76016541: ("Ingevec S.A.",                         "Construcción", "INGEVEC.SN",    True),
    92770000: ("Moller y Pérez-Cotapos S.A.",          "Construcción", "MOLLER.SN",     True),
    96561560: ("Sociedad Punta del Cobre (Pucobre)",   "Minería",      "PUCOBRE.SN",    True),
    92051000: ("Clínica Indisa S.A.",                  "Salud",        "INDISA.SN",     True),
    80860400: ("Blumar S.A.",                          "Pesca",        "BLUMAR.SN",     True),
    93711000: ("Camanchaca S.A.",                      "Pesca",        "CAMANCHACA.SN", True),
    96708470: ("Invercap S.A.",                        "Conglomerado", "INVERCAP.SN",   True),
    92544000: ("Cintac S.A."                     ,        "Industrial",   "CINTAC.SN",     True),
    96802690: ("Masisa S.A.",                          "Forestal",     "MASISA.SN",     True),
    #LOTE 3
    96947020: ("Empresas Hites S.A.",                  "Retail",       "HITES.SN",      True),
    76266594: ("Tricot S.A.",                          "Retail",       "TRICOT.SN",     True),
    70285500: ("Zona Franca de Iquique (Zofri)",       "Comercio",     "ZOFRI.SN",      True),
    96504980: ("Empresa Eléctrica Pehuenche S.A.",     "Eléctricas",   "PEHUENCHE.SN",  True),
    94270000: ("Almendral S.A.",                       "Conglomerado", "ALMENDRAL.SN",  True),
    96766600: ("Sociedad Química Schwager Energy",      "Energía",      "SCHWAGER.SN",   True),
    96970380: ("Enjoy S.A.",                           "Entretención", "ENJOY.SN",      True),
    95134000: ("Naviera / Navarino (Naviera)",         "Transporte",   "NAVIERA.SN",    True),


}

# Vistas derivadas — cada consumidor usa la que necesita.
NOMBRES_EMPRESAS = {rut: datos[0] for rut, datos in EMPRESAS.items()}
SECTORES_EMPRESAS = {rut: datos[1] for rut, datos in EMPRESAS.items()}
TICKERS_YAHOO = {rut: datos[2] for rut, datos in EMPRESAS.items()}
ACTIVOS = {rut: datos[3] for rut, datos in EMPRESAS.items()}
RUTS = list(EMPRESAS.keys())
# Solo las que tienen datos: úsalo en precios.py / ingesta.py para no gastar
# llamadas en empresas sin cotización.
RUTS_ACTIVOS = [rut for rut, datos in EMPRESAS.items() if datos[3]]
