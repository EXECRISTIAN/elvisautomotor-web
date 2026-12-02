// Proveedores de IA. Todos se conectan por la API compatible con OpenAI (chat/completions),
// que hoy ofrecen casi todos; "Personalizado" sirve para cualquier otro con esa API.

export type AiProviderPreset = {
  value: string
  label: string
  baseURL: string
  /** Modelo sugerido; se puede cambiar. */
  model: string
  /** Encabezado para la clave: Authorization: Bearer (por defecto) o api-key (Azure). */
  authHeader?: 'bearer' | 'api-key'
  needsKey: boolean
  hint: string
}

export const AI_PROVIDER_PRESETS: AiProviderPreset[] = [
  { value: 'openai', label: 'OpenAI (ChatGPT)', baseURL: 'https://api.openai.com/v1', model: 'gpt-5-mini', needsKey: true, hint: 'Clave en platform.openai.com → API keys.' },
  { value: 'anthropic', label: 'Anthropic (Claude)', baseURL: 'https://api.anthropic.com/v1', model: 'claude-sonnet-5-5', needsKey: true, hint: 'Clave en console.anthropic.com → API keys.' },
  { value: 'google', label: 'Google Gemini', baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash', needsKey: true, hint: 'Clave en aistudio.google.com → Get API key.' },
  { value: 'azure', label: 'Microsoft Azure OpenAI / Foundry', baseURL: 'https://TU-RECURSO.openai.azure.com/openai/v1', model: 'gpt-4.1-mini', authHeader: 'api-key', needsKey: true, hint: 'Reemplazá TU-RECURSO por el nombre de tu recurso; el modelo es el nombre de tu implementación.' },
  { value: 'mistral', label: 'Mistral', baseURL: 'https://api.mistral.ai/v1', model: 'mistral-medium-latest', needsKey: true, hint: 'Clave en console.mistral.ai.' },
  { value: 'groq', label: 'Groq', baseURL: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', needsKey: true, hint: 'Clave en console.groq.com.' },
  { value: 'deepseek', label: 'DeepSeek', baseURL: 'https://api.deepseek.com/v1', model: 'deepseek-chat', needsKey: true, hint: 'Clave en platform.deepseek.com.' },
  { value: 'xai', label: 'xAI (Grok)', baseURL: 'https://api.x.ai/v1', model: 'grok-4', needsKey: true, hint: 'Clave en console.x.ai.' },
  { value: 'openrouter', label: 'OpenRouter (cientos de modelos)', baseURL: 'https://openrouter.ai/api/v1', model: 'openai/gpt-5-mini', needsKey: true, hint: 'Una sola clave para modelos de todos los proveedores: openrouter.ai/keys.' },
  { value: 'ollama', label: 'Ollama / LM Studio (en tu servidor)', baseURL: 'http://localhost:11434/v1', model: 'llama3.1', needsKey: false, hint: 'Modelos propios corriendo en el mismo servidor. No necesita clave.' },
  { value: 'custom', label: 'Personalizado (compatible con OpenAI)', baseURL: 'https://', model: '', needsKey: false, hint: 'Cualquier servicio con API /chat/completions compatible con OpenAI.' },
]

export function aiPreset(value: unknown) {
  return AI_PROVIDER_PRESETS.find((p) => p.value === value) ?? AI_PROVIDER_PRESETS[AI_PROVIDER_PRESETS.length - 1]
}

/** null si la dirección sirve; si no, el motivo. Solo https, salvo un modelo local en el mismo servidor. */
export function aiBaseUrlProblem(raw: unknown): string | null {
  let url: URL
  try { url = new URL(String(raw || '').trim()) } catch { return 'La dirección del servicio no es válida.' }
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) return 'La dirección tiene que empezar con https:// (o http://localhost para un modelo local).'
  if (url.username || url.password) return 'La dirección no puede llevar usuario ni contraseña.'
  if (url.hostname.includes('TU-RECURSO'.toLowerCase())) return 'Completá el nombre de tu recurso de Azure en la dirección.'
  return null
}
