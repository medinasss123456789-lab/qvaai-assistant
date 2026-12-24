# QvaAI TRADING

Panel web de análisis técnico de criptomonedas, independiente de Floot.

## Funciones implementadas
- Datos públicos de futuros Bitunix: velas cerradas, tickers, libro de órdenes y funding rate.
- Gráfico de velas y selección de pares cripto.
- Intervalos 15m, 1h, 4h y 1d en la interfaz.
- Indicadores EMA 20/50/200, RSI 14 y ATR 14.
- Lectura orientativa de tendencia y rupturas de máximos/mínimos recientes.
- Detección geométrica básica de FVG recientes.
- Contexto del libro de órdenes: desequilibrio agregado de bids y asks.
- Chat contextual opcional mediante OpenAI API.
- Límite básico de solicitudes del chat para reducir abuso.

## Despliegue en Render
1. Conecta este repositorio a Render como **Web Service**.
2. Runtime: Node; Build command: `npm install`; Start command: `npm start`.
3. Añade `OPENAI_API_KEY` como variable secreta de Render para habilitar el chat. `OPENAI_MODEL` es opcional; valor predeterminado `gpt-4.1-mini`.
4. Despliega y comprueba `/api/health`.

El panel de mercado no necesita API key de Bitunix porque consulta endpoints públicos. El chat de IA sí requiere una clave de API de OpenAI y puede generar cargos por uso. No pegues claves privadas en el repositorio ni en el chat.

## Desarrollo local
Requiere Node.js 20 o superior:
```bash
npm install
cp .env.example .env
npm start
``
Abre `http://localhost:3000`.

## Estado y límites
Esta versión es **solo análisis**: no inicia sesión en exchanges, no lee cuentas privadas, no crea órdenes y no mueve fondos. Los indicadores y zonas FVG son heurísticos, no una estrategia validada ni una probabilidad de éxito. El desequilibrio del libro de órdenes es una fotografía de los niveles devueltos, no una medida completa de liquidez. No se ha completado backtesting, paper trading, autenticación de usuarios ni despliegue de producción.

Antes de operar con dinero real se necesitan pruebas automatizadas, backtesting con comisiones y deslizamiento, validación fuera de muestra, paper trading, controles de riesgo y revisión de seguridad.


Última actualización: pipeline de validación de sintaxis de Node.js 20 añadido en GitHub Actions.

## Terminal de práctica QvaTrade

Abre `/practice.html` en el sitio desplegado para utilizar el terminal de operaciones simuladas. Usa cotizaciones públicas de Bitunix para practicar; las operaciones son virtuales y no se envían órdenes ni se mueve dinero real.
