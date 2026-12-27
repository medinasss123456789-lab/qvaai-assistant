# QvaAI TRADING

Panel web de análisis técnico de criptomonedas, independiente de Floot.

## Funciones
- Datos públicos de futuros Bitunix: velas, tickers, libro de órdenes y funding rate.
- Gráfico de velas y selector dinámico de pares.
- Indicadores EMA 20/50/200, RSI 14 y ATR 14.
- Lectura orientativa de tendencia, rupturas recientes (BOS) y FVG heurísticos.
- Contexto de libro de órdenes y funding.
- Chat contextual opcional mediante OpenAI API.
- Terminal de práctica con saldo virtual, sin enviar órdenes ni mover dinero real.
- Dos modos de servidor: Node.js/Express (local o hosts Node) y Cloudflare Workers.

## Despliegue gratuito en Cloudflare Workers

El repositorio incluye `worker.js`, `wrangler.toml` y un flujo manual de GitHub Actions. Cloudflare Workers ofrece un nivel gratuito anunciado de 100.000 solicitudes al día y un límite de 10 ms de CPU por solicitud; los límites y condiciones pueden cambiar. Consulta [precios oficiales](https://www.cloudflare.com/plans/developer-platform-pricing/).

### Preparar Cloudflare
1. Crea una cuenta Cloudflare y comprueba que puedes utilizar Workers desde tu país y para el uso que pretendes darles.
2. En Cloudflare, crea un API Token con permisos de edición de Workers y copia el Account ID.
3. En GitHub abre Settings → Secrets and variables → Actions y crea dos secretos del repositorio:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
4. Abre Actions → **Deploy QvaAI to Cloudflare Workers** → Run workflow.
5. Cuando termine, abre el dominio `*.workers.dev` asignado por Cloudflare y comprueba `/api/health`.
6. Para habilitar el chat, configura `OPENAI_API_KEY` como secreto del Worker desde Cloudflare Dashboard → Workers & Pages → qvaai-trading → Settings → Variables and Secrets. `OPENAI_MODEL` tiene el valor predeterminado `gpt-4.1-mini`.

No introduzcas el token de Cloudflare ni la clave OpenAI en archivos del repositorio, el navegador o conversaciones públicas. Para habilitar la comprobación privada de Bitunix, configura `BITUNIX_API_KEY` y `BITUNIX_API_SECRET` como secretos del Worker (Settings → Variables and Secrets → Secrets). Usa una clave Bitunix con permiso de solo lectura y, si activaste lista blanca de IP, permite la IP de salida correspondiente según las opciones documentadas por el proveedor. El endpoint `GET /api/bitunix/connection` consulta únicamente posiciones pendientes; nunca envía órdenes. No configures credenciales en el navegador ni en GitHub.

El despliegue de la web y los datos públicos no necesitan una clave de Bitunix. El chat OpenAI sí puede generar cargos por uso; permanece desactivado si no configuras la clave.

### Alternativa: ejecución local con Node.js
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
GitHub Actions ejecuta estas comprobaciones en cada push y pull request.

## API disponible
- `GET /api/health`
- `GET /api/markets`
- `GET /api/tickers?symbol=BTCUSDT`
- `GET /api/candles?symbol=BTCUSDT&interval=1h`
- `GET /api/context?symbol=BTCUSDT`
- `GET /api/bitunix/connection` (verificación privada de solo lectura; requiere secretos)
- `POST /api/chat`

## Estado y límites
La aplicación está en **modo de análisis y práctica**: puede comprobar una conexión privada de Bitunix con permisos de solo lectura; no crea órdenes reales ni mueve fondos. Los indicadores y zonas son heurísticos; no constituyen una estrategia validada ni una probabilidad de éxito. No se ha completado backtesting, validación fuera de muestra ni auditoría de seguridad.

El límite del chat por IP en el Worker utiliza memoria temporal del proceso y es una protección básica, no un sistema de rate limiting distribuido. La disponibilidad de Cloudflare y de los servicios externos depende de las condiciones del proveedor y del país. No se garantiza el acceso desde Cuba hasta probarlo y verificar las condiciones legales y contractuales aplicables.

Antes de considerar trading con dinero real hacen falta pruebas históricas con comisiones y deslizamiento, paper trading, controles de riesgo, revisión de seguridad, asesoramiento legal y autorización de los proveedores correspondientes.
