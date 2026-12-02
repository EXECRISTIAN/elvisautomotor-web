import { createHmac, randomBytes, randomUUID } from 'node:crypto'

import type { WebhookEvent } from './catalog'
import { webhookBody, webhookSummary, type WebhookEnvelope } from './format'
import { assertDeliverableUrl } from './urlSafety'

// Envío en el momento (después de confirmar el hecho en la base): un intento, 8 segundos como
// máximo, y el resultado queda anotado en la conexión. Sin colas, reintentos ni tareas programadas.

const TIMEOUT_MS = 8000

export function newWebhookSecret() {
  return `whsec_${randomBytes(24).toString('base64url')}`
}

export function signWebhook(secret: string, timestamp: string, body: string) {
  return `t=${timestamp},v1=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`
}

type Endpoint = { id: string; url: string; preset: string; secret: string; events: unknown }

export async function deliverWebhook(context: any, endpoint: Endpoint, envelope: WebhookEnvelope) {
  const body = JSON.stringify(webhookBody(endpoint.preset, envelope))
  const timestamp = String(Math.floor(Date.now() / 1000))
  let status = 0
  let error = ''
  try {
    await assertDeliverableUrl(endpoint.url)
    const response = await fetch(endpoint.url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'ElvisAutomotores-Webhooks/1.0',
        'X-Elvis-Event': envelope.event,
        'X-Elvis-Delivery': envelope.id,
        'X-Elvis-Signature': signWebhook(endpoint.secret, timestamp, body),
      },
      body,
    })
    status = response.status
    if (!response.ok) error = `El servicio respondió ${response.status}`
    await response.body?.cancel().catch(() => {})
  } catch (cause) {
    error = cause instanceof Error ? (cause.name === 'TimeoutError' ? 'El servicio tardó demasiado en responder.' : cause.message) : 'No se pudo enviar.'
  }
  await context.sudo().prisma.webhookEndpoint.update({
    where: { id: endpoint.id },
    data: { lastStatus: status, lastError: error.slice(0, 300), lastDeliveredAt: new Date(), lastEvent: envelope.event },
  }).catch(() => {})
  return { ok: !error, status, error }
}

export function webhookEnvelope(event: WebhookEvent, data: Record<string, unknown>): WebhookEnvelope {
  return { id: randomUUID(), event, createdAt: new Date().toISOString(), summary: webhookSummary(event, data), data }
}

/**
 * Avisa a todas las conexiones activas suscriptas al evento. No bloquea a quien lo llama y nunca
 * falla: un servicio caído no puede frenar la carga de una consulta ni del tótem.
 */
export function emitWebhookEvent(context: any, event: WebhookEvent, data: Record<string, unknown>) {
  void (async () => {
    const endpoints: Endpoint[] = await context.sudo().prisma.webhookEndpoint.findMany({
      where: { active: true },
      select: { id: true, url: true, preset: true, secret: true, events: true },
    })
    const targets = endpoints.filter((e) => Array.isArray(e.events) && (e.events as unknown[]).includes(event))
    if (!targets.length) return
    const envelope = webhookEnvelope(event, data)
    await Promise.allSettled(targets.map((endpoint) => deliverWebhook(context, endpoint, envelope)))
  })().catch((error) => console.error('Webhook delivery failed:', error instanceof Error ? error.message : 'Unknown error'))
}
