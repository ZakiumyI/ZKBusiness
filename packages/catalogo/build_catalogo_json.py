#!/usr/bin/env python3
"""
Genera catalogo_zkb.json (fuente única de verdad TS + Python) desde los datos
canónicos. El campo `requiere` de subtotales/indicadores se calcula tokenizando
la fórmula, así la disponibilidad se propaga sola por el grafo de dependencias.
"""
import json, re

PRIMITIVOS = [
    ("activos_totales","Activos totales","balance","instant",["ifrs-full:Assets"],None),
    ("activos_corrientes","Activos corrientes","balance","instant",["ifrs-full:CurrentAssets"],None),
    ("activos_no_corrientes","Activos no corrientes","balance","instant",["ifrs-full:NoncurrentAssets"],None),
    ("efectivo_equivalentes","Efectivo y equivalentes","balance","instant",["ifrs-full:CashAndCashEquivalents"],None),
    ("inventarios","Inventarios","balance","instant",["ifrs-full:Inventories"],None),
    ("cuentas_por_cobrar","Cuentas por cobrar comerciales","balance","instant",["ifrs-full:TradeAndOtherCurrentReceivables","ifrs-full:CurrentTradeReceivables"],None),
    ("pasivos_totales","Pasivos totales","balance","instant",["ifrs-full:Liabilities"],None),
    ("pasivos_corrientes","Pasivos corrientes","balance","instant",["ifrs-full:CurrentLiabilities"],None),
    ("pasivos_no_corrientes","Pasivos no corrientes","balance","instant",["ifrs-full:NoncurrentLiabilities"],None),
    ("cuentas_por_pagar","Cuentas por pagar comerciales","balance","instant",["ifrs-full:TradeAndOtherCurrentPayables","ifrs-full:CurrentTradePayables"],None),
    ("deuda_fin_corriente","Deuda financiera corriente","balance","instant",
     ["ifrs-full:CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings","ifrs-full:ShorttermBorrowings","ifrs-full:OtherCurrentFinancialLiabilities","ifrs-full:CurrentBorrowings"],
     "Validado en Falabella/CMPC/Enel. NO usar ifrs-full:OtherFinancialLiabilities: es el TOTAL, no la línea corriente."),
    ("deuda_fin_no_corriente","Deuda financiera no corriente","balance","instant",
     ["ifrs-full:OtherNoncurrentFinancialLiabilities","ifrs-full:NoncurrentBorrowings","ifrs-full:LongtermBorrowings"],
     "Varía por empresa: OtherNoncurrentFinancialLiabilities (Falabella/Enel) o LongtermBorrowings (CMPC). Multi-candidato."),
    ("patrimonio_total","Patrimonio total","balance","instant",["ifrs-full:Equity"],None),
    ("patrimonio_controladora","Patrimonio atribuible a la controladora","balance","instant",["ifrs-full:EquityAttributableToOwnersOfParent"],None),
    # bloque holding bancario (solo conglomerados con banco)
    ("activos_no_bancarios","Total activos negocios no bancarios","balance","instant",["cl-hb:TotalActivosNegociosNoBancarios"],"Solo conglomerados con banco. == activos_corrientes + activos_no_corrientes."),
    ("activos_bancarios","Total activos servicios bancarios","balance","instant",["cl-hb:TotalActivosServiciosBancarios"],"Solo conglomerados con banco."),
    ("pasivos_no_bancarios","Total pasivos negocios no bancarios","balance","instant",["cl-hb:TotalPasivosNegociosNoBancarios"],"Solo conglomerados con banco."),
    ("pasivos_bancarios","Total pasivos servicios bancarios","balance","instant",["cl-hb:TotalPasivosServiciosBancarios"],"Solo conglomerados con banco."),
    # resultados
    ("ingresos","Ingresos de actividades ordinarias","resultados","duration",["ifrs-full:Revenue"],None),
    ("costo_ventas","Costo de ventas","resultados","duration",["ifrs-full:CostOfSales"],"Solo en presentación POR FUNCIÓN. Ausente por NATURALEZA (Enel). Ver arquetipos.presentacion_resultado."),
    ("costos_financieros","Costos financieros","resultados","duration",["ifrs-full:FinanceCosts"],None),
    ("ingresos_financieros","Ingresos financieros","resultados","duration",["ifrs-full:FinanceIncome","ifrs-full:RevenueFromInterest"],"Opcional; afina la reconstrucción de EBIT."),
    ("impuesto_ganancias","Impuesto a las ganancias","resultados","duration",["ifrs-full:IncomeTaxExpenseContinuingOperations"],None),
    ("ganancia_del_ejercicio","Ganancia (pérdida) del ejercicio","resultados","duration",["ifrs-full:ProfitLoss"],None),
    ("ganancia_controladora","Ganancia atribuible a la controladora","resultados","duration",["ifrs-full:ProfitLossAttributableToOwnersOfParent"],None),
    ("depreciacion_amortizacion","Depreciación y amortización","resultados","duration",["ifrs-full:DepreciationAndAmortisationExpense"],"A veces solo en flujos/notas. Sin este dato, EBITDA queda indisponible."),
    ("upa_basica","Utilidad por acción (básica)","resultados","duration",["ifrs-full:BasicEarningsLossPerShare"],"OJO ESCALA: en Falabella salió 0.1920 con unidad 'shares' (≈192 $/acción). Normalizar antes del PER."),
    ("flujo_operacional","Flujo de la operación (CFO)","flujos","duration",["ifrs-full:CashFlowsFromUsedInOperatingActivities"],None),
    ("flujo_inversion","Flujo de inversión","flujos","duration",["ifrs-full:CashFlowsFromUsedInInvestingActivities"],None),
]

# clave, nombre, estado, periodo, estrategia, qnames, derivacion, latex, nota
SUBTOTALES = [
    ("ganancia_bruta","Ganancia bruta","resultados","duration","directo_o_derivado",["ifrs-full:GrossProfit"],
     "ingresos - costo_ventas","\\text{Ingresos} - \\text{Costo de ventas}",
     "N/A por NATURALEZA: sin GrossProfit y sin costo_ventas, tampoco se puede derivar."),
    ("ebit","Resultado operacional (EBIT)","resultados","duration","directo_o_derivado",["ifrs-full:ProfitLossFromOperatingActivities"],
     "ganancia_del_ejercicio + impuesto_ganancias + costos_financieros - ingresos_financieros",
     "U_{neta} + \\text{Impuesto} + \\text{Costos fin.} - \\text{Ingresos fin.}",
     "Preferir el tag reportado. Reconstrucción aproximada (en Falabella desviaba ~18%): usarla solo como fallback."),
    ("deuda_financiera_total","Deuda financiera total","balance","instant","derivado",[],
     "deuda_fin_corriente + deuda_fin_no_corriente","\\text{Deuda fin. corriente} + \\text{Deuda fin. no corriente}",
     "Siempre derivado: no hay un único tag IFRS."),
    ("deuda_financiera_neta","Deuda financiera neta","balance","instant","derivado",[],
     "deuda_financiera_total - efectivo_equivalentes","\\text{Deuda financiera total} - \\text{Efectivo}",None),
    ("ebitda","EBITDA","resultados","duration","derivado",[],
     "ebit + depreciacion_amortizacion","\\text{EBIT} + \\text{Depreciación y amortización}",
     "Indisponible si falta depreciacion_amortizacion. No inventar cero."),
]

# clave, nombre, familia, expresion, latex, dependencia, promedioSaldo, nota
INDICADORES = [
    ("razon_corriente","Razón corriente","liquidez","activos_corrientes / pasivos_corrientes","\\dfrac{\\text{Activos corrientes}}{\\text{Pasivos corrientes}}","fundamental",False,None),
    ("prueba_acida","Prueba ácida","liquidez","(activos_corrientes - inventarios) / pasivos_corrientes","\\dfrac{\\text{Activos corrientes} - \\text{Inventarios}}{\\text{Pasivos corrientes}}","fundamental",False,"Variante elegida: restar inventarios."),
    ("razon_efectivo","Razón de efectivo","liquidez","efectivo_equivalentes / pasivos_corrientes","\\dfrac{\\text{Efectivo y equivalentes}}{\\text{Pasivos corrientes}}","fundamental",False,None),
    ("razon_endeudamiento","Razón de endeudamiento","endeudamiento","pasivos_totales / activos_totales","\\dfrac{\\text{Pasivos totales}}{\\text{Activos totales}}","fundamental",False,None),
    ("deuda_patrimonio","Deuda / Patrimonio","endeudamiento","pasivos_totales / patrimonio_total","\\dfrac{\\text{Pasivos totales}}{\\text{Patrimonio total}}","fundamental",False,"Usa pasivos totales; ver leverage_financiero."),
    ("leverage_financiero","Leverage financiero","endeudamiento","deuda_financiera_total / patrimonio_total","\\dfrac{\\text{Deuda financiera total}}{\\text{Patrimonio total}}","fundamental",False,None),
    ("deuda_ebitda","Deuda neta / EBITDA","endeudamiento","deuda_financiera_neta / ebitda","\\dfrac{\\text{Deuda financiera neta}}{\\text{EBITDA}}","fundamental",False,"N/A si falta EBITDA (D&A)."),
    ("cobertura_intereses","Cobertura de intereses","endeudamiento","ebit / costos_financieros","\\dfrac{\\text{EBIT}}{\\text{Costos financieros}}","fundamental",False,None),
    ("margen_bruto","Margen bruto","rentabilidad","ganancia_bruta / ingresos","\\dfrac{\\text{Ganancia bruta}}{\\text{Ingresos}}","fundamental",False,"N/A por NATURALEZA (sin ganancia bruta)."),
    ("margen_operacional","Margen operacional","rentabilidad","ebit / ingresos","\\dfrac{\\text{EBIT}}{\\text{Ingresos}}","fundamental",False,None),
    ("margen_neto","Margen neto","rentabilidad","ganancia_del_ejercicio / ingresos","\\dfrac{\\text{Ganancia del ejercicio}}{\\text{Ingresos}}","fundamental",False,None),
    ("margen_ebitda","Margen EBITDA","rentabilidad","ebitda / ingresos","\\dfrac{\\text{EBITDA}}{\\text{Ingresos}}","fundamental",False,None),
    ("roa","ROA — retorno sobre activos","rentabilidad","ganancia_del_ejercicio / activos_totales","\\dfrac{\\text{Ganancia del ejercicio}}{\\text{Activos totales}}","fundamental",True,"Idealmente activos promedio; v1 cierre."),
    ("roe","ROE — retorno sobre patrimonio","rentabilidad","ganancia_controladora / patrimonio_controladora","\\dfrac{\\text{Ganancia}_{\\text{controladora}}}{\\text{Patrimonio}_{\\text{controladora}}}","fundamental",True,"Emparejar controladora con controladora."),
    ("roic","ROIC — retorno sobre capital invertido","retorno_capital","ebit * (1 - impuesto_ganancias / (ganancia_del_ejercicio + impuesto_ganancias)) / (deuda_financiera_total + patrimonio_total)","\\dfrac{\\text{EBIT} \\cdot (1 - t)}{\\text{Deuda fin.} + \\text{Patrimonio}}","fundamental",True,"Definición elegida: NOPAT = EBIT·(1−t); capital = deuda fin. + patrimonio."),
    ("rotacion_inventarios","Rotación de inventarios","eficiencia","costo_ventas / inventarios","\\dfrac{\\text{Costo de ventas}}{\\text{Inventarios}}","fundamental",True,"N/A por NATURALEZA (sin costo_ventas)."),
    ("dias_inventario","Días de inventario","eficiencia","365 / rotacion_inventarios","\\dfrac{365}{\\text{Rotación de inventarios}}","fundamental",False,"Ajustar 365 → días del período si es trimestral."),
    ("dso","Días de cobro (DSO)","eficiencia","365 * cuentas_por_cobrar / ingresos","\\dfrac{\\text{Cuentas por cobrar}}{\\text{Ingresos}} \\times 365","fundamental",True,None),
    ("dpo","Días de pago (DPO)","eficiencia","365 * cuentas_por_pagar / costo_ventas","\\dfrac{\\text{Cuentas por pagar}}{\\text{Costo de ventas}} \\times 365","fundamental",True,"N/A por NATURALEZA (sin costo_ventas)."),
    ("ciclo_conversion_efectivo","Ciclo de conversión de efectivo","eficiencia","dias_inventario + dso - dpo","\\text{Días inv.} + \\text{DSO} - \\text{DPO}","fundamental",False,None),
    ("rotacion_activos","Rotación de activos","eficiencia","ingresos / activos_totales","\\dfrac{\\text{Ingresos}}{\\text{Activos totales}}","fundamental",True,None),
    ("per","PER — precio / utilidad","valoracion","precio / upa_basica","\\dfrac{\\text{Precio}}{\\text{UPA}}","precio",False,None),
    ("p_valor_libro","Precio / Valor libro (P/B)","valoracion","precio / (patrimonio_controladora / acciones_en_circulacion)","\\dfrac{\\text{Precio}}{\\text{Patrimonio}_{ctrl} / \\text{N.º acciones}}","precio",False,None),
    ("ev_ebitda","EV / EBITDA","valoracion","(precio * acciones_en_circulacion + deuda_financiera_neta) / ebitda","\\dfrac{\\text{Capitalización} + \\text{Deuda fin. neta}}{\\text{EBITDA}}","precio",False,None),
    ("dividend_yield","Dividend yield","valoracion","dividendo_por_accion / precio","\\dfrac{\\text{Dividendo por acción}}{\\text{Precio}}","precio",False,None),
]

# Inputs externos al XBRL (feed de mercado, Fase 2)
INPUTS_MERCADO = {"precio","acciones_en_circulacion","dividendo_por_accion"}

# --- Grafo de dependencias: extraer claves referenciadas en una fórmula ---
CLAVES = {p[0] for p in PRIMITIVOS} | {s[0] for s in SUBTOTALES} | {i[0] for i in INDICADORES} | INPUTS_MERCADO
def requiere(expr, propia):
    toks = set(re.findall(r"[a-z_][a-z0-9_]*", expr))
    return sorted((toks & CLAVES) - {propia})

# Descripciones en lenguaje simple (qué mide y cómo leerlo). Conocimiento
# estándar de análisis financiero / finanzas corporativas.
DESCRIPCIONES = {
    "razon_corriente": "Mide si la empresa puede pagar sus deudas de corto plazo con sus activos de corto plazo. Sobre 1, los activos corrientes cubren los pasivos corrientes; muy alto puede indicar recursos ociosos.",
    "prueba_acida": "Como la razón corriente pero sin contar inventarios, los activos más difíciles de liquidar rápido. Es una prueba de liquidez más exigente.",
    "razon_efectivo": "La versión más estricta de liquidez: cuánto de la deuda de corto plazo se cubre solo con caja y equivalentes, sin depender de cobrar o vender nada.",
    "razon_endeudamiento": "Qué proporción de los activos está financiada con deuda. Más alto significa mayor dependencia de acreedores y menos colchón patrimonial.",
    "deuda_patrimonio": "Compara todo lo que la empresa debe con lo que aportan los dueños. Un valor alto amplifica tanto las ganancias como los riesgos.",
    "leverage_financiero": "Como deuda/patrimonio pero contando solo la deuda financiera (bancos, bonos), no proveedores. Aísla el endeudamiento con costo de interés.",
    "deuda_ebitda": "Cuántos años de generación de caja operativa (EBITDA) tomaría pagar la deuda financiera neta. La medida que más miran bancos y clasificadoras.",
    "cobertura_intereses": "Cuántas veces las ganancias operativas alcanzan para pagar los intereses de la deuda. Bajo 1, no genera lo suficiente para cubrirlos.",
    "margen_bruto": "De cada peso vendido, cuánto queda tras el costo directo de lo vendido. Refleja poder de precio y eficiencia productiva.",
    "margen_operacional": "De cada peso vendido, cuánto queda tras los costos y gastos de operar, antes de intereses e impuestos. Mide la rentabilidad del negocio en sí.",
    "margen_neto": "De cada peso vendido, cuánto termina como utilidad final, después de todo: costos, gastos, intereses e impuestos.",
    "margen_ebitda": "Rentabilidad operativa antes de descontar depreciación y amortización. Aproxima la caja que genera la operación por cada peso vendido.",
    "roa": "Cuánta utilidad genera por cada peso de activos que posee. Mide qué tan bien usa sus recursos para producir ganancias.",
    "roe": "Cuánta utilidad genera por cada peso que aportaron los dueños. Es el retorno del accionista, a comparar con lo que exigiría por su capital.",
    "roic": "Retorno sobre el capital total invertido (deuda + patrimonio), ajustado por impuestos. Indica si la empresa crea valor por sobre el costo de su capital.",
    "rotacion_inventarios": "Cuántas veces al año vende y repone su inventario. Más alto sugiere operación ágil; muy bajo, mercadería estancada.",
    "dias_inventario": "En promedio, cuántos días tarda el inventario en venderse. Es la rotación expresada en días; menos es mejor.",
    "dso": "Días promedio que tarda en cobrar a sus clientes tras una venta. Más días es más plata inmovilizada en cuentas por cobrar.",
    "dpo": "Días promedio que tarda en pagar a proveedores. Más días mejora la caja, pero muy alto puede tensar la relación con ellos.",
    "ciclo_conversion_efectivo": "Días netos entre pagar por producir y cobrar por vender. Más corto significa menos capital de trabajo atado.",
    "rotacion_activos": "Cuántos pesos de venta genera por cada peso de activos. Mide la eficiencia con que los activos producen ingresos.",
    "per": "Cuántas veces la utilidad por acción está pagando el mercado por la acción. Alto puede indicar expectativas de crecimiento o sobrevaloración.",
    "p_valor_libro": "Compara el precio de mercado con el valor contable del patrimonio por acción. Bajo 1, cotiza por debajo de su valor libro.",
    "ev_ebitda": "Valor total de la empresa (capitalización + deuda neta) en relación a su EBITDA. Múltiplo que neutraliza la estructura de deuda.",
    "dividend_yield": "Cuánto reparte en dividendos al año como porcentaje del precio. Es el retorno directo en efectivo para el accionista.",
}

def build():
    primitivos = [dict(zip(["clave","nombre","estado","periodo","qnames","nota"], p)) for p in PRIMITIVOS]
    for p in primitivos:
        if p["nota"] is None: del p["nota"]

    subtotales = []
    for c,n,est,per,strat,qn,deriv,latex,nota in SUBTOTALES:
        d = {"clave":c,"nombre":n,"estado":est,"periodo":per,"estrategia":strat,"qnames":qn,
             "derivacion":deriv,"requiere":requiere(deriv,c),"latex":latex}
        if nota: d["nota"]=nota
        subtotales.append(d)

    indicadores = []
    for c,n,fam,expr,latex,dep,prom,nota in INDICADORES:
        d = {"clave":c,"nombre":n,"familia":fam,"expresion":expr,"requiere":requiere(expr,c),
             "latex":latex,"dependencia":dep}
        if prom: d["promedioSaldo"]=True
        if DESCRIPCIONES.get(c): d["descripcion"]=DESCRIPCIONES[c]
        if nota: d["nota"]=nota
        indicadores.append(d)

    catalogo = {
        "version":"1.0.0",
        "fuente":"CMF Chile — XBRL (taxonomías cl-ci / cl-hb / ifrs-full)",
        "validado_en":[
            "Falabella 2024-12 — conglomerado con banco (balance reconciliado al peso)",
            "CMPC 2024-12 — industrial por función",
            "Enel Chile 2024-12 — utility por naturaleza",
        ],
        "notas": {
            "capas":"3 capas: primitivos (siempre del XBRL), subtotales (preferir reportado, derivar como fallback, guardar procedencia), indicadores (siempre calculados, nunca reportados → comparabilidad).",
            "cobertura":"Medir contra el conjunto APLICABLE por arquetipo, no contra el total plano. Un concepto ausente por arquetipo es N/A esperado, no un hueco.",
            "namespaces":"cl-ci suele espejar ifrs-full (cl-ci:ActivosME == ifrs-full:Assets). Buscar el espejo antes de dar un concepto por ausente.",
            "escala":"XBRL en pesos aunque el estado esté en miles. UPA puede venir con escala/unidad anómala.",
        },
        "arquetipos": {
            "tiene_bloque_bancario": {
                "deteccion":"presencia del qname cl-hb:TotalActivosServiciosBancarios",
                "efecto":"aplican los primitivos *_bancarios / *_no_bancarios; activo_total = no_bancarios + bancarios; los ratios de clasificación (razón corriente, etc.) se interpretan sobre el bloque NO bancario.",
            },
            "presentacion_resultado": {
                "valores":["funcion","naturaleza"],
                "deteccion":"'funcion' si existe ifrs-full:GrossProfit; si no, 'naturaleza'.",
                "efecto":"en 'naturaleza' no hay costo_ventas ni ganancia_bruta; por el grafo `requiere`, quedan N/A: margen_bruto, ganancia_bruta, rotacion_inventarios, dias_inventario, dpo, ciclo_conversion_efectivo.",
            },
        },
        "primitivos":primitivos,
        "subtotales":subtotales,
        "indicadores":indicadores,
    }
    return catalogo

if __name__ == "__main__":
    cat = build()
    out = "/mnt/user-data/outputs/catalogo_zkb.json"
    with open(out,"w",encoding="utf-8") as f:
        json.dump(cat,f,ensure_ascii=False,indent=2)
    print("Escrito:", out)
    print(f"primitivos={len(cat['primitivos'])} subtotales={len(cat['subtotales'])} indicadores={len(cat['indicadores'])}")
