# Integraciones y módulos

Todo lo que la base trae para conectar el sitio con otros servicios. Cada integración es un
módulo independiente:

- **Se prende y apaga** en `site.config.ts` → `features.integrations` (o con `SITE_FEATURES`,
  por ejemplo `SITE_FEATURES="-integrations.analytics,+integrations.aiAssistant"`).
- **Se activa solo si tiene sus datos**: los públicos van en `site.config.ts` → `integrations`;
  las claves secretas, en el `.env` del servidor (ver `.env.example`).
- **No arrastra al resto**: si está apagada o le faltan datos, no se carga. En el sitio público
  cada una corre aislada (`ModuleBoundary`): si un servicio externo falla, se oculta y la página
  sigue. Las rutas de un módulo apagado responden 404.

El estado de todas se ve en **Panel → Integraciones → Módulos** (qué está activo y qué dato falta).

## Resumen

| Módulo (`features.integrations.*`) | Qué hace | Datos públicos (`site.config.ts`) | Secretos (`.env`) |
| --- | --- | --- | --- |
| `analytics` | Google Analytics 4, Google Tag Manager, Meta Pixel, Microsoft Clarity, Plausible, Umami | `integrations.analytics.*` | — |
| `cookieConsent` | Aviso de cookies: Google, Meta y Clarity esperan a que el visitante acepte | — | — |
| `captcha` | Anti-spam invisible en formularios y registro de clientes | `integrations.captcha.provider`, `.siteKey` | `CAPTCHA_SECRET_KEY` |
| `aiAssistant` | Chat con IA para visitantes (apagado por defecto) | `integrations.aiAssistant.*` | IA del panel |
| `ai` | IA del panel + servidor MCP | — | Panel → Integraciones → IA |
| `chatWidget` | Tawk.to, Crisp o Tidio | `integrations.chatWidget.*` | — |
| `customScripts` | Código propio en `<head>` | `integrations.customHead` | — |
| `onlinePayments` | Cobros con Mercado Pago y Stripe | — | `MERCADOPAGO_*`, `STRIPE_*` |
| `publicApi` | API REST `/api/v1` (documentación: `/api/v1/openapi.json`) | — | Claves en el panel |
| `healthCheck` | `GET /api/health` para monitoreo | — | — |

Siempre disponibles (no dependen de un módulo): avisos a otros servicios (webhooks a Google
Chat, Teams, Slack, Discord, Zapier, Make, n8n…), correo SMTP y archivos en S3.

## Analítica

Completar solo las que se usen:

```ts
integrations: {
  analytics: {
    ga4: 'G-XXXXXXX',
    gtm: 'GTM-XXXXXXX',
    metaPixel: '1234567890',
    clarity: 'abcd1234',
    plausibleDomain: 'midominio.com',
    umamiId: 'xxxxxxxx-xxxx-...', umamiSrc: 'https://cloud.umami.is/script.js',
  },
}
```

Eventos que se envían solos, sin tocar las pantallas: `contact_click` (WhatsApp, teléfono,
email; en Meta: *Contact*), `form_submit` (cualquier formulario; en Meta: *Lead*) y
`assistant_start`. Para enviar otros desde el código:
`trackEvent('nombre', { dato: 'valor' })` (`features/integrations/site/track.ts`).

Con `cookieConsent` encendido aparece el aviso y un enlace "Preferencias de cookies" en el pie.
Plausible y Umami no usan cookies y se cargan siempre.

## Anti-spam

1. Crear el sitio en [Cloudflare Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile)
   (recomendado, gratis) o en [reCAPTCHA v3](https://www.google.com/recaptcha/admin).
2. `site.config.ts`: `captcha: { provider: 'turnstile', siteKey: '0x4AAA...' }`.
3. `.env`: `CAPTCHA_SECRET_KEY=...`.

Al abrir la página se verifica al visitante en segundo plano y queda una cookie firmada por
30 minutos; todos los formularios públicos (`features/storefront/actions/submissions.ts`) y el
registro de clientes la exigen. Sin módulo o sin claves, no se exige nada.

## Asistente de IA en el sitio

1. Configurar una IA en **Panel → Integraciones → Inteligencia artificial** (OpenAI, Claude,
   Gemini, Mistral, Groq, DeepSeek, Grok, OpenRouter, Azure, Ollama o cualquiera compatible).
2. Encender `features.integrations.aiAssistant` en `site.config.ts`.
3. Opcional: `integrations.aiAssistant.name`, `.greeting` e `.instructions` (tono, qué ofrecer).

Responde con los datos del negocio (Panel → Configuración), las páginas encendidas y los autos
publicados. No inventa precios ni condiciones, y tiene un límite de 20 mensajes cada 10 minutos
por visitante. **Cada consulta gasta créditos del proveedor de IA.**

## Pagos

**Mercado Pago** (Checkout Pro):

1. `.env`: `MERCADOPAGO_ACCESS_TOKEN` (Credenciales de tu integración).
2. En Mercado Pago → Webhooks: dirección `https://<dominio>/api/payment-webhooks/pp_mercadopago`,
   evento *Pagos*. Copiar la clave secreta a `MERCADOPAGO_WEBHOOK_SECRET`.
3. En **Panel → Pagos**, elegir el proveedor *Mercado Pago* (se crea con el asistente inicial;
   en una base existente, agregarlo con adaptador "Mercado Pago" y código `pp_mercadopago`).

**Stripe**: `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET`; avisos a
`https://<dominio>/api/payment-webhooks/pp_stripe_stripe`.

Otro proveedor: crear `features/integrations/payment/<nombre>.ts` con las mismas funciones que
`stripe.ts` y sumarlo en `features/integrations/payment/index.ts`. También se puede usar un
adaptador externo por HTTPS desde el panel.

## Correo

Cualquier SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`. Sirve para
Gmail / Google Workspace, Microsoft 365, Resend, Brevo, Amazon SES, Mailgun o Postmark.

## API, webhooks y MCP

- **API REST** (`/api/v1`): claves en Panel → Integraciones → API. Especificación OpenAPI en
  `/api/v1/openapi.json`.
- **Avisos** (webhooks): Panel → Integraciones → Avisos. Formatos listos para Google Chat,
  Teams, Slack, Discord y JSON firmado para Zapier, Make, n8n o servicios propios.
- **MCP** (`/api/mcp-transport`): conecta agentes de IA (Claude, ChatGPT…) al panel.

## Estado del servidor

`GET /api/health` → `{ "status": "ok", "database": "ok", "build": "...", "uptimeSeconds": 123 }`
(503 si la base de datos no responde). Sirve para UptimeRobot, Better Stack o el chequeo de
Railway / Docker. No muestra configuración.

## Sumar una integración nueva

1. Agregar el interruptor en `features/site/types.ts` (`integrations`) y en `site.config.ts`.
2. Si tiene rutas, sumarlas a `ROUTE_FEATURES` (`features/site/index.ts`) y empezar el handler
   con `disabledApiResponse(...)`.
3. Si va en el sitio público, montarla en `features/integrations/site/SiteIntegrations.tsx`
   dentro de un `ModuleBoundary`.
4. Registrarla en `features/integrations/registry.ts` para que aparezca en Panel → Módulos.
