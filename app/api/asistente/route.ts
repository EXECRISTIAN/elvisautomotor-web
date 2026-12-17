// Asistente de IA del sitio público. Módulo integrations.aiAssistant (site.config.ts).
// Usa la IA configurada en Panel → Integraciones; si no hay, responde 503 y el sitio sigue igual.
import { NextResponse } from 'next/server'
import { generateText } from 'ai'

import { disabledApiResponse } from '@/features/site'
import { buildSystemPrompt, createRateLimiter, parseMessages } from '@/features/integrations/assistant/rules'

const allow = createRateLimiter(20, 10 * 60 * 1000)

export async function POST(request: Request) {
  const disabled = disabledApiResponse(new URL(request.url).pathname)
  if (disabled) return disabled
  if (Number(request.headers.get('content-length') || 0) > 50_000) return NextResponse.json({ error: 'Mensaje demasiado largo.' }, { status: 413 })
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || request.headers.get('x-real-ip') || 'local'
  if (!allow(ip)) return NextResponse.json({ error: 'Hiciste muchas preguntas seguidas. Espera unos minutos.' }, { status: 429 })

  const messages = parseMessages(await request.json().catch(() => null))
  if (!messages) return NextResponse.json({ error: 'Mensaje no válido.' }, { status: 400 })

  try {
    const [{ keystoneContext }, { resolveSharedAiProvider, aiLanguageModel }, { loadAssistantFacts }] = await Promise.all([
      import('@/features/keystone/context'),
      import('@/features/ai/resolveProvider'),
      import('@/features/integrations/assistant/facts'),
    ])
    const provider = await resolveSharedAiProvider(keystoneContext)
    if (!provider) return NextResponse.json({ error: 'El asistente no está disponible en este momento.' }, { status: 503 })
    const { text } = await generateText({
      model: aiLanguageModel(provider),
      system: buildSystemPrompt(await loadAssistantFacts()),
      messages,
      maxOutputTokens: 500,
      temperature: 0.4,
      abortSignal: AbortSignal.timeout(30_000),
    })
    return NextResponse.json({ reply: text.trim() || 'No tengo una respuesta para eso. ¿Quieres que te pase el contacto del equipo?' })
  } catch (error) {
    console.warn('[asistente] error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'No pude responder ahora. Intenta de nuevo en un rato.' }, { status: 502 })
  }
}
