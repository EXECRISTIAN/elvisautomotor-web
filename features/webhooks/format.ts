import { WEBHOOK_EVENTS, WEBHOOK_PRESETS, type WebhookEvent } from './catalog'
import { site } from '../site'

export type WebhookEnvelope = {
  id: string
  event: WebhookEvent
  createdAt: string
  summary: string
  data: Record<string, unknown>
}

/** Una línea legible para Chat, Teams o Slack. */
export function webhookSummary(event: WebhookEvent, data: Record<string, any>) {
  if (event === 'test') return `Prueba de conexión desde ${site.brand.name}. Si ves este mensaje, quedó conectado.`
  if (event === 'lead.created') {
    const who = [data.firstName, data.lastName].filter(Boolean).join(' ') || 'Sin nombre'
    return `Nueva consulta: ${who}${data.phone ? ` · ${data.phone}` : ''}${data.sourceLabel ? ` · ${data.sourceLabel}` : ''}`
  }
  if (event === 'totem.visit.created') {
    return `Llegó a la agencia: ${data.name || 'Sin nombre'} · ${data.reasonLabel || data.reason} · código ${data.ticketCode}`
  }
  if (event === 'totem.visit.updated') {
    return `Visita ${data.ticketCode}: ${data.statusLabel || data.status}${data.attendedBy ? ` (${data.attendedBy})` : ''}`
  }
  return WEBHOOK_EVENTS.find((e) => e.value === event)?.label ?? event
}

/** Cuerpo del POST según el servicio de destino. */
export function webhookBody(preset: string, envelope: WebhookEnvelope): unknown {
  const format = WEBHOOK_PRESETS.find((p) => p.value === preset)?.format ?? 'json'
  if (format === 'text') return { text: envelope.summary }
  if (format === 'teams') {
    const facts = Object.entries(envelope.data)
      .filter(([, v]) => v !== null && v !== undefined && v !== '' && typeof v !== 'object')
      .slice(0, 10)
      .map(([title, value]) => ({ title, value: String(value) }))
    return {
      type: 'message',
      // Los flujos de Teams leen `attachments`; el resto de los campos sirve a Power Automate.
      attachments: [{
        contentType: 'application/vnd.microsoft.card.adaptive',
        content: {
          $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
          type: 'AdaptiveCard',
          version: '1.4',
          body: [
            { type: 'TextBlock', text: envelope.summary, weight: 'Bolder', wrap: true },
            ...(facts.length ? [{ type: 'FactSet', facts }] : []),
          ],
        },
      }],
      event: envelope.event,
      data: envelope.data,
    }
  }
  return envelope
}
