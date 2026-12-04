// Servicios de voz (texto a audio) para los llamados de la pantalla de turnos.

export type TtsPreset = {
  value: 'openai' | 'google' | 'azure' | 'elevenlabs'
  label: string
  /** Para OpenAI y compatibles: dirección de la API (vacía = la de OpenAI o la del proveedor de IA). */
  baseURL: string
  model: string
  voice: string
  region: string
  hint: string
}

export const TTS_PRESETS: TtsPreset[] = [
  { value: 'openai', label: 'OpenAI o compatible (Azure OpenAI, voces locales)', baseURL: 'https://api.openai.com/v1', model: 'gpt-4o-mini-tts', voice: 'nova', region: '', hint: 'API /audio/speech. Si dejás la clave vacía se usa la del proveedor de IA de Integraciones.' },
  { value: 'google', label: 'Google Cloud Text-to-Speech', baseURL: '', model: '', voice: 'es-US-Neural2-A', region: '', hint: 'Clave de API de Google Cloud con Text-to-Speech habilitado. Voz: por ejemplo es-US-Neural2-A o es-ES-Neural2-A.' },
  { value: 'azure', label: 'Microsoft Azure Speech', baseURL: '', model: '', voice: 'es-AR-ElenaNeural', region: 'eastus', hint: 'Clave y región del recurso de Speech. Voces argentinas: es-AR-ElenaNeural, es-AR-TomasNeural.' },
  { value: 'elevenlabs', label: 'ElevenLabs', baseURL: '', model: 'eleven_multilingual_v2', voice: '', region: '', hint: 'Clave de ElevenLabs y el ID de la voz (Voice ID) que elijas en su biblioteca.' },
]

export function ttsPreset(value: unknown) {
  return TTS_PRESETS.find((p) => p.value === value) ?? TTS_PRESETS[0]
}
