// Registro de integraciones: qué servicios externos trae la base, de qué módulo dependen
// y qué datos les faltan. Solo servidor (lee variables de entorno). Nunca devuelve valores
// secretos: solo los NOMBRES de lo que falta.
//
// Cada integración es independiente: si su módulo está apagado o le faltan datos, no se
// carga y el resto del sitio sigue igual. Para sumar una, agregar una entrada acá.

import { isEnabled, site, type FeatureKey } from '@/features/site'

export type IntegrationCategory = 'Analítica' | 'Anti-spam' | 'Inteligencia artificial' | 'Chat' | 'Pagos' | 'Email' | 'Archivos' | 'API' | 'Sitio'

type Requirement =
  /** Variable de entorno (secreta o de servidor). */
  | { env: string }
  /** Dato público en site.config.ts (ruta para mostrar + valor). */
  | { config: string; value: string }

type IntegrationDef = {
  id: string
  name: string
  category: IntegrationCategory
  feature: FeatureKey | null
  description: string
  /** Todos obligatorios. */
  requires: Requirement[]
  /** Opcionales recomendados (se muestran como sugerencia). */
  optional?: Requirement[]
  /** Si true, alcanza con que se cumpla uno de requires (ej. varias opciones de analítica). */
  anyOf?: boolean
}

const a = site.integrations.analytics
const cfg = (path: string, value: string): Requirement => ({ config: path, value })

const DEFINITIONS: IntegrationDef[] = [
  // Analítica (cada una por separado: se carga la que tenga su id)
  { id: 'ga4', name: 'Google Analytics 4', category: 'Analítica', feature: 'integrations.analytics', description: 'Visitas, fuentes de tráfico y conversiones.', requires: [cfg('integrations.analytics.ga4', a.ga4)] },
  { id: 'gtm', name: 'Google Tag Manager', category: 'Analítica', feature: 'integrations.analytics', description: 'Contenedor para cargar etiquetas sin tocar código.', requires: [cfg('integrations.analytics.gtm', a.gtm)] },
  { id: 'meta-pixel', name: 'Meta Pixel (Facebook / Instagram)', category: 'Analítica', feature: 'integrations.analytics', description: 'Medición y públicos para anuncios de Meta.', requires: [cfg('integrations.analytics.metaPixel', a.metaPixel)] },
  { id: 'clarity', name: 'Microsoft Clarity', category: 'Analítica', feature: 'integrations.analytics', description: 'Mapas de calor y grabaciones de sesión.', requires: [cfg('integrations.analytics.clarity', a.clarity)] },
  { id: 'plausible', name: 'Plausible', category: 'Analítica', feature: 'integrations.analytics', description: 'Analítica simple y sin cookies.', requires: [cfg('integrations.analytics.plausibleDomain', a.plausibleDomain)] },
  { id: 'umami', name: 'Umami', category: 'Analítica', feature: 'integrations.analytics', description: 'Analítica propia o en la nube, sin cookies.', requires: [cfg('integrations.analytics.umamiId', a.umamiId), cfg('integrations.analytics.umamiSrc', a.umamiSrc)] },
  { id: 'cookie-consent', name: 'Aviso de cookies', category: 'Sitio', feature: 'integrations.cookieConsent', description: 'La analítica con cookies se carga recién cuando el visitante acepta.', requires: [] },

  // Anti-spam
  { id: 'captcha', name: site.integrations.captcha.provider === 'recaptcha' ? 'Google reCAPTCHA v3' : 'Cloudflare Turnstile', category: 'Anti-spam', feature: 'integrations.captcha', description: 'Verificación invisible antes de aceptar formularios públicos.', requires: [cfg('integrations.captcha.provider', site.integrations.captcha.provider), cfg('integrations.captcha.siteKey', site.integrations.captcha.siteKey), { env: 'CAPTCHA_SECRET_KEY' }] },

  // IA
  { id: 'ai', name: 'IA del panel (11 proveedores)', category: 'Inteligencia artificial', feature: 'integrations.ai', description: 'OpenAI, Claude, Gemini, Mistral, Groq, DeepSeek, Grok, OpenRouter, Azure, Ollama o cualquiera compatible. Se configura en la pestaña Inteligencia artificial.', requires: [] },
  { id: 'ai-assistant', name: 'Asistente de IA en el sitio', category: 'Inteligencia artificial', feature: 'integrations.aiAssistant', description: 'Chat para visitantes que responde con los datos del negocio y los autos publicados. Usa la IA configurada en la pestaña Inteligencia artificial.', requires: [] },
  { id: 'mcp', name: 'Servidor MCP', category: 'Inteligencia artificial', feature: 'integrations.ai', description: 'Conecta Claude, ChatGPT u otros agentes al panel (/api/mcp-transport).', requires: [] },

  // Chat
  { id: 'chat-widget', name: `Chat ${{ tawk: 'Tawk.to', crisp: 'Crisp', tidio: 'Tidio', '': '' }[site.integrations.chatWidget.provider] || '(Tawk.to, Crisp o Tidio)'}`, category: 'Chat', feature: 'integrations.chatWidget', description: 'Chat en vivo de terceros en el sitio público.', requires: [cfg('integrations.chatWidget.provider', site.integrations.chatWidget.provider), cfg('integrations.chatWidget.id', site.integrations.chatWidget.id)] },
  { id: 'custom-head', name: 'Código propio en <head>', category: 'Sitio', feature: 'integrations.customScripts', description: 'Verificaciones de dominio, píxeles u otras etiquetas que no estén en la lista.', requires: [cfg('integrations.customHead', site.integrations.customHead)] },

  // Pagos
  { id: 'mercadopago', name: 'Mercado Pago', category: 'Pagos', feature: 'integrations.onlinePayments', description: 'Checkout Pro: tarjetas, dinero en cuenta y medios locales.', requires: [{ env: 'MERCADOPAGO_ACCESS_TOKEN' }], optional: [{ env: 'MERCADOPAGO_WEBHOOK_SECRET' }] },
  { id: 'stripe', name: 'Stripe', category: 'Pagos', feature: 'integrations.onlinePayments', description: 'Tarjetas internacionales.', requires: [{ env: 'STRIPE_SECRET_KEY' }, { env: 'STRIPE_WEBHOOK_SECRET' }] },

  // Email y archivos
  { id: 'smtp', name: 'Correo (SMTP)', category: 'Email', feature: null, description: 'Avisos y recuperación de contraseña. Sirve cualquier SMTP: Gmail, Microsoft 365, Resend, Brevo, Amazon SES, Mailgun.', requires: [{ env: 'SMTP_HOST' }, { env: 'SMTP_USER' }, { env: 'SMTP_PASSWORD' }, { env: 'SMTP_FROM' }] },
  { id: 's3', name: 'Archivos e imágenes (S3)', category: 'Archivos', feature: null, description: 'Fotos de autos y documentos. Sirve Amazon S3, Cloudflare R2, Backblaze B2, MinIO o DigitalOcean Spaces.', requires: [{ env: 'S3_BUCKET_NAME' }, { env: 'S3_ACCESS_KEY_ID' }, { env: 'S3_SECRET_ACCESS_KEY' }, { env: 'S3_REGION' }] },

  // API
  { id: 'public-api', name: 'API REST pública', category: 'API', feature: 'integrations.publicApi', description: 'Inventario, consultas y más para servicios propios (/api/v1, documentación en /api/v1/openapi.json). Claves en la pestaña API.', requires: [] },
  { id: 'webhooks', name: 'Avisos a otros servicios (webhooks)', category: 'API', feature: null, description: 'Google Chat, Teams, Slack, Discord, Zapier, Make, n8n o cualquier URL.', requires: [] },
  { id: 'health', name: 'Estado del servidor', category: 'API', feature: 'integrations.healthCheck', description: 'GET /api/health para monitoreo (UptimeRobot, Better Stack, balanceadores).', requires: [] },
]

function has(req: Requirement) {
  return 'env' in req ? Boolean(process.env[req.env]?.trim()) : Boolean(req.value?.trim())
}
function label(req: Requirement) {
  return 'env' in req ? `${req.env} (.env)` : `${req.config} (site.config.ts)`
}

export type IntegrationStatus = {
  id: string
  name: string
  category: IntegrationCategory
  description: string
  /** null = siempre disponible (no depende de un módulo). */
  feature: FeatureKey | null
  enabled: boolean
  configured: boolean
  /** Activa = módulo encendido y datos completos. */
  active: boolean
  /** Tiene al menos uno de sus datos cargado (para distinguir "sin configurar" de "a medio cargar"). */
  started: boolean
  /** No necesita datos: con el módulo encendido ya está disponible. */
  needsNothing: boolean
  missing: string[]
  suggested: string[]
}

export function integrationStatuses(): IntegrationStatus[] {
  return DEFINITIONS.map((def) => {
    const missingReqs = def.requires.filter((req) => !has(req))
    const configured = def.anyOf ? def.requires.some(has) : missingReqs.length === 0
    const enabled = def.feature ? isEnabled(def.feature) : true
    return {
      id: def.id,
      name: def.name,
      category: def.category,
      description: def.description,
      feature: def.feature,
      enabled,
      configured,
      active: enabled && configured,
      started: def.requires.some(has),
      needsNothing: def.requires.length === 0,
      missing: configured ? [] : missingReqs.map(label),
      suggested: (def.optional || []).filter((req) => !has(req)).map(label),
    }
  })
}

export function isIntegrationActive(id: string) {
  return integrationStatuses().find((status) => status.id === id)?.active ?? false
}
