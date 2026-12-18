# QvaAI Assistant

Sitio web de chat en español conectado a un modelo de IA mediante API. Es un proyecto inicial independiente de Floot.

## Publicarlo sin Floot (Render + GitHub)

1. Crea una cuenta en GitHub y un repositorio nuevo llamado `qvaai-assistant`.
2. Descomprime este proyecto y sube todos sus archivos al repositorio. No subas el archivo `.env` ni ninguna clave secreta.
3. Crea una cuenta en Render y elige **New → Web Service**.
4. Conecta el repositorio de GitHub.
5. Render puede detectar `render.yaml`. Si solicita configuración manual:
   - Runtime: Node
   - Build command: `npm install`
   - Start command: `npm start`
6. En **Environment**, añade:
   - `OPENAI_API_KEY`: tu clave privada de API
   - `OPENAI_MODEL`: `gpt-4.1-mini`
7. Pulsa Deploy. Render te dará una dirección pública `onrender.com`.

## Probar en tu computadora

Requiere Node.js 20 o superior.

```bash
npm install
cp .env.example .env
# Edita .env y añade tu clave privada
npm start
```

Abre http://localhost:3000.

## Seguridad y límites actuales

- La clave API solo se lee en el servidor y no debe compartirse en el chat ni subirse a GitHub.
- El uso de la API puede generar cargos del proveedor. Configura límites de gasto en tu cuenta de API.
- El plan gratuito de alojamiento puede dormir cuando no recibe tráfico y tardar en despertar; las condiciones del proveedor pueden cambiar.
- Esta versión incluye chat y contexto de la conversación actual del navegador. Todavía no incluye registro, base de datos persistente, búsqueda web, carga de documentos, memoria entre sesiones ni moderación avanzada.
- No contiene el entrenamiento, parámetros privados ni toda la información interna de ChatGPT. Responde con el modelo configurado mediante API.
- Antes de abrirlo al público, añade autenticación, límites por usuario/IP, protección contra abuso, política de privacidad y controles de seguridad.
