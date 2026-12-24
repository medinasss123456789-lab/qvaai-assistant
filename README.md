# QvaAI TRADING

Primera versión del panel de análisis técnico de criptomonedas, independiente de Floot.

## Funciones de esta versión
- Consulta datos públicos de futuros de Bitunix (sin claves privadas).
- Gráfico de velas y selección de BTCUSDT, ETHUSDT, SOLUSDT, BNBUSDT, XRPUSDT y DOGEUSDT.
- Intervalos 15m, 1h, 4h y 1d.
- Indicadores EMA 20/50/200, RSI 14 y ATR 14.
- Lectura orientativa de tendencia y ruptura de máximos/mínimos recientes.
- Chat de análisis opcional mediante OpenAI API.

## Despliegue en Render
- Runtime: Node
- Build: `npm install`
- Start: `npm start`
- Variables: `OPENAI_API_KEY` (opcional para el chat) y `OPENAI_MODEL` (por defecto `gpt-4.1-mini`).

No subas claves privadas ni archivos `.env` al repositorio. La conexión de mercado usa endpoints públicos documentados por Bitunix. El chat IA requiere una clave de API y puede generar cargos.

## Límites importantes
Esta versión es de análisis solamente: no conecta cuentas privadas, no crea órdenes y no mueve fondos. Los indicadores son cálculos técnicos básicos, no una estrategia validada ni una promesa de rentabilidad. Antes de considerar señales operativas se necesitan pruebas automatizadas, backtesting con comisiones y deslizamiento, validación fuera de muestra y paper trading.
