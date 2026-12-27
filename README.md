# QvaAI TRADING

Panel web de análisis técnico de criptomonedas, independiente de Floot.

## Funciones
- Datos públicos de futuros Bitunix: velas, tickers, libro de órdenes y funding rate.
- Gráfico de velas y selector dinámico de pares.
- Indicadores EMA 20/50/200, RSI 14 y ATR 14.
- Lectura orientativa de tendencia, rupturas recientes (BOS) y FVG heurísticos.
- Contexto de libro de órdenes y funding.
- Asistente contextual local, sin OpenAI ni proveedor externo de IA.
- Terminal de práctica con saldo virtual, sin enviar órdenes ni mover dinero real.
- Servidor Node.js/Express, compatible con Railway y ejecución local.

## Despliegue en Railway (plan Free)

El repositorio está preparado para desplegarse desde GitHub en Railway mediante `railway.json`. El plan Free ofrece actualmente $5 de uso mensual sin tarjeta; los servicios duermen tras 5–10 minutos sin tráfico y despiertan con la siguiente solicitud. Si se agota el crédito, el servicio se detiene hasta el siguiente ciclo. Consulta [el plan Free oficial](https://docs.railway.com/pricing/free-plan).

1. Conecta tu cuenta de Railway y crea un proyecto nuevo desde el repositorio GitHub `medinasss123456789-lab/qvaai-assistant`.
2. Railway detectará `railway.json` y ejecutará `npm start`.
3. En el servicio, abre **Variables** y añade los secretos necesarios:
   - `BITUNIX_API_KEY`: API Key de Bitunix con permiso de solo lectura.
   - `BITUNIX_API_SECRET`: Secret correspondiente, guardado únicamente en Railway.
   - `OPENAI_API_KEY`: opcional; necesario para habilitar el chat IA y puede generar cargos por uso.
   - `OPENAI_MODEL`: opcional; predeterminado `gpt-4.1-mini`.
4. En **Settings → Networking**, genera un dominio público `*.up.railway.app`.
5. Comprueba que `https://TU-DOMINIO/api/health` devuelve `ok: true`.
6. Comprueba `/api/markets` y `/api/candles?symbol=BTCUSDT&interval=1h`.
7. Comprueba `/api/bitunix/connection` para validar las credenciales privadas de solo lectura.

No introduzcas secretos en GitHub, archivos del repositorio, el navegador ni conversaciones públicas. No compartas tu Secret Key. Si Bitunix tiene lista blanca de IP, revisa la configuración de IP permitidas del proveedor y el tipo de salida de red disponible en Railway antes de dar la conexión por válida.

## Ejecución local

Requiere Node.js 20 o superior:
```bash
npm install
cp .env.example .env
npm start
``
Abre `http://localhost:3000`.

## Desarrollo y pruebas
```bash
npm run check
npm test
``

## API disponible
- `GET /api/health`
- `GET /api/markets`
- `GET /api/tickers?symbol=BTCUSDT`
- `GET /api/candles?symbol=BTCUSDT&interval=1h`
- `GET /api/context?symbol=BTCUSDT`
- `GET /api/bitunix/connection` (verificación privada de solo lectura; requiere secretos)
- `POST /api/chat` (motor local; no requiere otra API)

## Estado y límites

La aplicación está en **modo de análisis y práctica**: puede consultar datos públicos y comprobar una conexión privada de Bitunix con permisos de solo lectura; no crea órdenes reales ni mueve fondos. Los indicadores y zonas son heurísticos; no constituyen una estrategia validada ni una probabilidad de éxito. No se ha completado backtesting, validación fuera de muestra ni auditoría de seguridad.

El asistente responde mediante reglas locales y datos del mercado; no usa una API de IA externa. El servicio gratuito de Railway puede dormir, reiniciarse y detenerse si se agotan los créditos mensuales; no es alojamiento 24/7 garantizado. La disponibilidad desde Cuba depende de las condiciones del proveedor y de las restricciones legales aplicables; debe comprobarse desde la cuenta y ubicación de uso.

Antes de considerar trading con dinero real hacen falta pruebas históricas con comisiones y deslizamiento, paper trading, controles de riesgo, revisión de seguridad, asesoramiento legal y autorización de los proveedores correspondientes.
