import { createOpenAICompatible } from '@ai-sdk/openai-compatible'

import { aiPreset } from './providers'
import { openSecret } from './secretBox'

export type ResolvedAiProvider = {
  provider: string
  label: string
  baseURL: string
  apiKey: string
  model: string
  maxTokens?: number
  authHeader: 'bearer' | 'api-key'
}

/**
 * Proveedor de IA compartido: primero el configurado en Panel → Integraciones; si no hay,
 * las variables OPENROUTER_* del servidor (como antes).
 */
export async function resolveSharedAiProvider(context: any): Promise<ResolvedAiProvider | null> {
  const row = await context.sudo().prisma.aiProviderConfig.findFirst().catch(() => null)
  if (row?.active && row.baseURL && row.model) {
    const preset = aiPreset(row.provider)
    const apiKey = openSecret(row.apiKeySealed)
    if (apiKey || !preset.needsKey) {
      return {
        provider: preset.value,
        label: preset.label,
        baseURL: row.baseURL.replace(/\/+$/, ''),
        apiKey,
        model: row.model,
        maxTokens: row.maxTokens || undefined,
        authHeader: preset.authHeader ?? 'bearer',
      }
    }
  }
  if (process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_MODEL) {
    return {
      provider: 'openrouter',
      label: 'OpenRouter',
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey: process.env.OPENROUTER_API_KEY,
      model: process.env.OPENROUTER_MODEL,
      maxTokens: process.env.OPENROUTER_MAX_TOKENS ? parseInt(process.env.OPENROUTER_MAX_TOKENS, 10) : 4000,
      authHeader: 'bearer',
    }
  }
  return null
}

export function aiLanguageModel(resolved: Pick<ResolvedAiProvider, 'provider' | 'baseURL' | 'apiKey' | 'model' | 'authHeader'>) {
  const provider = createOpenAICompatible({
    name: resolved.provider,
    baseURL: resolved.baseURL,
    ...(resolved.authHeader === 'api-key'
      ? { headers: { 'api-key': resolved.apiKey } }
      : resolved.apiKey ? { apiKey: resolved.apiKey } : {}),
  })
  return provider.chatModel(resolved.model)
}

/** Pregunta corta para "Probar conexión". Devuelve la respuesta o el error del servicio. */
export async function testAiProvider(resolved: ResolvedAiProvider) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (resolved.authHeader === 'api-key') headers['api-key'] = resolved.apiKey
  else if (resolved.apiKey) headers.Authorization = `Bearer ${resolved.apiKey}`
  try {
    const response = await fetch(`${resolved.baseURL}/chat/completions`, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
      headers,
      body: JSON.stringify({
        model: resolved.model,
        max_tokens: 40,
        messages: [{ role: 'user', content: 'Respondé solo: "Conexión correcta".' }],
      }),
    })
    const text = await response.text()
    if (!response.ok) {
      let detail = ''
      try { const body = JSON.parse(text); detail = body?.error?.message || body?.message || '' } catch {}
      return { ok: false as const, error: `El servicio respondió ${response.status}${detail ? `: ${String(detail).slice(0, 200)}` : ''}` }
    }
    const body = JSON.parse(text)
    return { ok: true as const, reply: String(body?.choices?.[0]?.message?.content ?? '').slice(0, 200) }
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? (error.name === 'TimeoutError' ? 'El servicio tardó demasiado.' : error.message) : 'No se pudo conectar.' }
  }
}

/** Pide un texto corto al proveedor de IA (sin streaming). Lanza un error con el detalle del servicio. */
export async function aiShortText(resolved: ResolvedAiProvider, messages: Array<{ role: 'system' | 'user'; content: string }>, maxTokens = 200) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (resolved.authHeader === 'api-key') headers['api-key'] = resolved.apiKey
  else if (resolved.apiKey) headers.Authorization = `Bearer ${resolved.apiKey}`
  const response = await fetch(`${resolved.baseURL}/chat/completions`, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
    headers,
    body: JSON.stringify({ model: resolved.model, max_tokens: maxTokens, temperature: 0.3, messages }),
  })
  const text = await response.text()
  if (!response.ok) {
    let detail = ''
    try { const body = JSON.parse(text); detail = body?.error?.message || body?.message || '' } catch {}
    throw new Error(`La IA respondió ${response.status}${detail ? `: ${String(detail).slice(0, 200)}` : ''}`)
  }
  return String(JSON.parse(text)?.choices?.[0]?.message?.content ?? '').trim()
}
