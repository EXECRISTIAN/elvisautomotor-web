import { aiBaseUrlProblem } from './providers'
import type { ResolvedAiProvider } from './resolveProvider'
import { ttsPreset } from './ttsPresets'

// Texto a voz para los llamados de la pantalla de turnos. Cada servicio devuelve un MP3.

export type TtsSettings = {
  provider: string
  baseURL: string
  model: string
  voice: string
  region: string
  apiKey: string
}

export type ResolvedTts = TtsSettings & { authHeader: 'bearer' | 'api-key' }

/** Completa lo configurado con los valores del servicio y, para OpenAI sin clave propia, usa el proveedor de IA. */
export function resolveTts(settings: TtsSettings, shared: ResolvedAiProvider | null): ResolvedTts | { error: string } {
  const preset = ttsPreset(settings.provider)
  const resolved: ResolvedTts = {
    provider: preset.value,
    baseURL: (settings.baseURL || '').replace(/\/+$/, ''),
    model: settings.model || preset.model,
    voice: settings.voice || preset.voice,
    region: settings.region || preset.region,
    apiKey: settings.apiKey,
    authHeader: 'bearer',
  }
  if (preset.value === 'openai') {
    if (!resolved.apiKey && shared) {
      resolved.apiKey = shared.apiKey
      resolved.authHeader = shared.authHeader
      if (!resolved.baseURL) resolved.baseURL = shared.baseURL
    }
    if (!resolved.baseURL) resolved.baseURL = preset.baseURL
    const problem = aiBaseUrlProblem(resolved.baseURL)
    if (problem) return { error: problem }
  }
  if (!resolved.apiKey && !/localhost|127\.0\.0\.1/.test(resolved.baseURL)) return { error: 'Falta la clave del servicio de voz.' }
  if (preset.value === 'elevenlabs' && !resolved.voice) return { error: 'Falta el ID de la voz de ElevenLabs.' }
  if (preset.value === 'azure' && !/^[a-z0-9-]{2,40}$/.test(resolved.region)) return { error: 'Falta la región de Azure (por ejemplo eastus).' }
  return resolved
}

function escapeXml(text: string) {
  return text.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c] as string))
}

async function failure(response: Response) {
  const text = await response.text().catch(() => '')
  let detail = ''
  try { const body = JSON.parse(text); detail = body?.error?.message || body?.detail?.message || body?.message || '' } catch { detail = text.slice(0, 120) }
  return new Error(`El servicio de voz respondió ${response.status}${detail ? `: ${String(detail).slice(0, 200)}` : ''}`)
}

/** Crea el audio. Devuelve el MP3 y su formato. */
export async function synthesizeSpeech(tts: ResolvedTts, text: string): Promise<{ audio: Buffer; mime: string }> {
  const signal = AbortSignal.timeout(25_000)
  const input = text.slice(0, 600)
  let response: Response
  if (tts.provider === 'google') {
    const languageCode = /^[a-z]{2}-[A-Z]{2}/.exec(tts.voice)?.[0] ?? 'es-US'
    response = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(tts.apiKey)}`, {
      method: 'POST', signal, redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: { text: input }, voice: { languageCode, name: tts.voice }, audioConfig: { audioEncoding: 'MP3', speakingRate: 0.95 } }),
    })
    if (!response.ok) throw await failure(response)
    const body = await response.json()
    if (!body?.audioContent) throw new Error('El servicio de voz no devolvió audio.')
    return { audio: Buffer.from(body.audioContent, 'base64'), mime: 'audio/mpeg' }
  }
  if (tts.provider === 'azure') {
    const lang = /^[a-z]{2}-[A-Z]{2}/.exec(tts.voice)?.[0] ?? 'es-AR'
    response = await fetch(`https://${tts.region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST', signal, redirect: 'error',
      headers: {
        'Ocp-Apim-Subscription-Key': tts.apiKey,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
        'User-Agent': 'elvis-totem',
      },
      body: `<speak version="1.0" xml:lang="${lang}"><voice name="${escapeXml(tts.voice)}">${escapeXml(input)}</voice></speak>`,
    })
  } else if (tts.provider === 'elevenlabs') {
    response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(tts.voice)}?output_format=mp3_44100_128`, {
      method: 'POST', signal, redirect: 'error',
      headers: { 'xi-api-key': tts.apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text: input, model_id: tts.model }),
    })
  } else {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (tts.authHeader === 'api-key') headers['api-key'] = tts.apiKey
    else if (tts.apiKey) headers.Authorization = `Bearer ${tts.apiKey}`
    response = await fetch(`${tts.baseURL}/audio/speech`, {
      method: 'POST', signal, redirect: 'error', headers,
      body: JSON.stringify({ model: tts.model, voice: tts.voice, input, response_format: 'mp3', ...(/gpt-4o/.test(tts.model) ? { instructions: 'Hablá en español rioplatense, con tono amable y claro, como en la recepción de una concesionaria.' } : {}) }),
    })
  }
  if (!response.ok) throw await failure(response)
  const audio = Buffer.from(await response.arrayBuffer())
  if (audio.length < 200) throw new Error('El servicio de voz devolvió un audio vacío.')
  return { audio, mime: response.headers.get('content-type')?.split(';')[0] || 'audio/mpeg' }
}
