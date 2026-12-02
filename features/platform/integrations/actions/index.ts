'use server'

import { keystoneClient } from '@/features/dashboard/lib/keystoneClient'
import { aiBaseUrlProblem, aiPreset } from '@/features/ai/providers'
import { testAiProvider } from '@/features/ai/resolveProvider'
import { openSecret } from '@/features/ai/secretBox'
import { keystoneContext } from '@/features/keystone/context'
import { cleanWebhookEvents, cleanWebhookPreset } from '@/features/webhooks/catalog'
import { deliverWebhook, webhookEnvelope } from '@/features/webhooks/deliver'
import { webhookUrlProblem } from '@/features/webhooks/urlSafety'

export type WebhookRow = {
  id: string
  name: string
  preset: string
  url: string
  events: string[] | null
  secret: string | null
  active: boolean
  lastEvent: string | null
  lastStatus: number | null
  lastError: string | null
  lastDeliveredAt: string | null
}

export type AiSettings = {
  active: boolean
  provider: string
  baseURL: string
  model: string
  maxTokens: number
  apiKeyPreview: string
}

export type ApiKeyRow = { id: string; name: string; status: string; scopes: string[] | null; tokenPreview: string | null; lastUsedAt: string | null }

const WEBHOOK_FIELDS = 'id name preset url events secret active lastEvent lastStatus lastError lastDeliveredAt'
const AI_FIELDS = 'id active provider baseURL model maxTokens apiKeyPreview'

async function canManageSettings() {
  const me = await keystoneClient<{ authenticatedItem: { role: { canManageSettings: boolean | null } | null } | null }>(
    `query { authenticatedItem { ... on User { role { canManageSettings } } } }`, {}, { cache: 'no-store' })
  return me.success && me.data.authenticatedItem?.role?.canManageSettings === true
}

export async function getIntegrations() {
  if (!(await canManageSettings())) return { success: false as const, error: 'Solo un administrador puede ver y cambiar las integraciones.' }
  const response = await keystoneClient<{ webhookEndpoints: WebhookRow[]; aiProviderConfig: (AiSettings & { id: string }) | null; apiKeys: ApiKeyRow[] }>(`
    query Integrations {
      webhookEndpoints(orderBy: [{ createdAt: asc }]) { ${WEBHOOK_FIELDS} }
      aiProviderConfig { ${AI_FIELDS} }
      apiKeys(orderBy: [{ createdAt: desc }], take: 50) { id name status scopes tokenPreview lastUsedAt }
    }
  `, {}, { cache: 'no-store' })
  if (!response.success) return { success: false as const, error: response.error }
  const ai = response.data.aiProviderConfig
  const fallback = !ai?.active && process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_MODEL ? process.env.OPENROUTER_MODEL : null
  return {
    success: true as const,
    data: {
      webhooks: response.data.webhookEndpoints ?? [],
      ai: {
        active: Boolean(ai?.active),
        provider: ai?.provider || 'openai',
        baseURL: ai?.baseURL || aiPreset(ai?.provider || 'openai').baseURL,
        model: ai?.model || aiPreset(ai?.provider || 'openai').model,
        maxTokens: ai?.maxTokens || 4000,
        apiKeyPreview: ai?.apiKeyPreview || '',
      } satisfies AiSettings,
      /** Modelo que se usa hoy por variables de entorno si no hay uno configurado acá. */
      envFallbackModel: fallback,
      apiKeys: response.data.apiKeys ?? [],
    },
  }
}

// ── Conexiones (webhooks) ─────────────────────────────────────────────────────

export async function saveWebhook(input: { id?: string; name: string; preset: string; url: string; events: string[]; active: boolean }) {
  const name = String(input.name || '').trim().slice(0, 80)
  if (!name) return { success: false as const, error: 'Poné un nombre para reconocer la conexión.' }
  const problem = webhookUrlProblem(input.url)
  if (problem) return { success: false as const, error: problem }
  const events = cleanWebhookEvents(input.events)
  if (!events.length) return { success: false as const, error: 'Elegí al menos un evento.' }
  const data = { name, preset: cleanWebhookPreset(input.preset), url: String(input.url).trim(), events, active: Boolean(input.active) }
  const response = input.id
    ? await keystoneClient<{ result: WebhookRow }>(`mutation ($id: ID!, $data: WebhookEndpointUpdateInput!) { result: updateWebhookEndpoint(where: { id: $id }, data: $data) { ${WEBHOOK_FIELDS} } }`, { id: input.id, data })
    : await keystoneClient<{ result: WebhookRow }>(`mutation ($data: WebhookEndpointCreateInput!) { result: createWebhookEndpoint(data: $data) { ${WEBHOOK_FIELDS} } }`, { data })
  if (!response.success) return { success: false as const, error: response.error }
  return { success: true as const, data: response.data.result }
}

export async function deleteWebhook(id: string) {
  const response = await keystoneClient(`mutation ($id: ID!) { deleteWebhookEndpoint(where: { id: $id }) { id } }`, { id })
  if (!response.success) return { success: false as const, error: response.error }
  return { success: true as const }
}

/** Manda un evento de prueba ahora y devuelve qué respondió el servicio. */
export async function testWebhook(id: string) {
  const found = await keystoneClient<{ webhookEndpoint: WebhookRow | null }>(`query ($id: ID!) { webhookEndpoint(where: { id: $id }) { ${WEBHOOK_FIELDS} } }`, { id }, { cache: 'no-store' })
  if (!found.success || !found.data.webhookEndpoint) return { success: false as const, error: found.success ? 'No existe esa conexión.' : found.error }
  const endpoint = found.data.webhookEndpoint
  const envelope = webhookEnvelope('test', {
    ticketCode: 'A-001', name: 'Cliente de prueba', reason: 'buy-new', reasonLabel: 'Comprar un 0 km', phone: '1122334455', note: 'Evento de prueba enviado desde Panel → Integraciones.',
  })
  const result = await deliverWebhook(keystoneContext, { id: endpoint.id, url: endpoint.url, preset: endpoint.preset, secret: endpoint.secret || '', events: endpoint.events }, envelope)
  const refreshed = await keystoneClient<{ webhookEndpoint: WebhookRow | null }>(`query ($id: ID!) { webhookEndpoint(where: { id: $id }) { ${WEBHOOK_FIELDS} } }`, { id }, { cache: 'no-store' })
  return { success: true as const, data: { ...result, row: refreshed.success ? refreshed.data.webhookEndpoint : null } }
}

// ── Inteligencia artificial ───────────────────────────────────────────────────

export async function saveAiSettings(input: AiSettings & { apiKey?: string; clearKey?: boolean }) {
  const preset = aiPreset(input.provider)
  const baseURL = String(input.baseURL || '').trim().replace(/\/+$/, '')
  const problem = aiBaseUrlProblem(baseURL)
  if (problem) return { success: false as const, error: problem }
  const model = String(input.model || '').trim().slice(0, 200)
  if (!model) return { success: false as const, error: 'Escribí el nombre del modelo.' }
  const maxTokens = Math.min(200000, Math.max(100, Math.round(Number(input.maxTokens) || 4000)))
  const data: Record<string, unknown> = { active: Boolean(input.active), provider: preset.value, baseURL, model, maxTokens }
  const apiKey = String(input.apiKey || '').trim()
  if (apiKey) data.apiKeySealed = apiKey
  else if (input.clearKey) data.apiKeySealed = ''
  const current = await keystoneClient<{ aiProviderConfig: { id: string; apiKeyPreview: string | null } | null }>(`query { aiProviderConfig { id apiKeyPreview } }`, {}, { cache: 'no-store' })
  if (!current.success) return { success: false as const, error: current.error }
  const hasKey = apiKey || (!input.clearKey && current.data.aiProviderConfig?.apiKeyPreview)
  if (data.active && preset.needsKey && !hasKey) return { success: false as const, error: `${preset.label} necesita una clave de API.` }
  const response = current.data.aiProviderConfig
    ? await keystoneClient<{ result: AiSettings }>(`mutation ($data: AiProviderConfigUpdateInput!) { result: updateAiProviderConfig(data: $data) { ${AI_FIELDS} } }`, { data })
    : await keystoneClient<{ result: AiSettings }>(`mutation ($data: AiProviderConfigCreateInput!) { result: createAiProviderConfig(data: $data) { ${AI_FIELDS} } }`, { data })
  if (!response.success) return { success: false as const, error: response.error }
  return { success: true as const, data: response.data.result }
}

/** Prueba con lo que está en el formulario; si no se escribió clave, usa la guardada. */
export async function testAiSettings(input: AiSettings & { apiKey?: string }) {
  if (!(await canManageSettings())) return { success: false as const, error: 'Solo un administrador puede probar la conexión.' }
  const preset = aiPreset(input.provider)
  const baseURL = String(input.baseURL || '').trim().replace(/\/+$/, '')
  const problem = aiBaseUrlProblem(baseURL)
  if (problem) return { success: false as const, error: problem }
  let apiKey = String(input.apiKey || '').trim()
  if (!apiKey) {
    const row = await keystoneContext.sudo().prisma.aiProviderConfig.findFirst({ select: { apiKeySealed: true } }).catch(() => null)
    apiKey = openSecret(row?.apiKeySealed)
  }
  if (preset.needsKey && !apiKey) return { success: false as const, error: 'Falta la clave de API.' }
  const result = await testAiProvider({ provider: preset.value, label: preset.label, baseURL, model: String(input.model || '').trim(), apiKey, authHeader: preset.authHeader ?? 'bearer' })
  return result.ok ? { success: true as const, data: { reply: result.reply } } : { success: false as const, error: result.error }
}
