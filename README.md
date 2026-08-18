# ZKBusiness (ZKB)

**Simulador educativo de inversión en la bolsa chilena.** ZKB permite aprender a invertir en acciones del mercado chileno (IPSA) usando capital virtual, con datos financieros reales, sin arriesgar dinero.

> Proyecto full-stack desarrollado de forma individual, desde el diseño de la base de datos hasta el despliegue.

---

## ¿Qué es?

ZKB es una plataforma pensada para que cualquier persona en Chile aprenda a invertir sin miedo a perder dinero real. Simula la compra y venta de acciones de empresas chilenas usando **cotizaciones e indicadores financieros reales**, e incorpora elementos de juego (misiones, niveles, rankings y torneos) para hacer el aprendizaje entretenido y sostenido en el tiempo.

Está orientada específicamente al mercado chileno: trabaja con empresas del IPSA, indicadores del sistema bancario publicados por la CMF, y valores en pesos chilenos.

## Funcionalidades principales

- **Simulador de cartera** — compra y venta de acciones con capital virtual, aplicando spreads realistas y seguimiento del patrimonio en el tiempo.
- **Datos reales del mercado chileno** — precios históricos, estados financieros y dividendos de empresas del IPSA, más indicadores del sistema bancario (CMF).
- **Fichas de empresa** — análisis financiero por compañía, con indicadores clave y su evolución.
- **Sistema de progresión** — un puntaje de "Inversor" que sube al operar bien, leer noticias del mercado y mantener constancia, con niveles y ranking global.
- **Misiones e insignias** — más de 250 misiones con niveles y recompensas, e insignias coleccionables que se desbloquean al progresar.
- **Torneos por temporada** — eventos de inversión, adivinación de variaciones y predicción de indicadores, con rankings.
- **Noticias del mercado** — noticias financieras y hechos esenciales, con opción de guardarlas.
- **Perfil y estadísticas** — historial de rendimiento, estadísticas de juego y personalización.

## Tecnologías principales

- **Frontend:** React + TypeScript
- **Backend:** Node.js + Express + TypeScript
- **Base de datos:** PostgreSQL
- **Procesamiento de datos:** workers en Python para la ingesta de datos financieros

La aplicación integra fuentes de datos oficiales del mercado chileno y procesa estados financieros para calcular indicadores.

## Fuente de datos

Los indicadores del sistema bancario provienen de la **Comisión para el Mercado Financiero (CMF)** de Chile. Los datos de mercado se obtienen de fuentes públicas y se procesan para uso educativo.

## Estado del proyecto

En desarrollo activo. Actualmente preparando el despliegue de la primera versión pública.

## Aviso

ZKB es una herramienta **educativa y de simulación**. No constituye asesoría financiera ni recomendación de inversión. Las decisiones de inversión reales deben tomarse con la orientación de un profesional.

---

*Desarrollado por Carlos Bustos — Ingeniería Civil en Computación, Universidad del Bío-Bío.*
