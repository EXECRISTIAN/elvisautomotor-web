// Mercado Pago (Checkout Pro) con la misma forma que el adaptador de Stripe. Sin SDK: API REST.
// Variables: MERCADOPAGO_ACCESS_TOKEN (obligatoria), MERCADOPAGO_WEBHOOK_SECRET (recomendada,
// verifica la firma de los avisos) y MERCADOPAGO_NOTIFICATION_URL (opcional; por defecto
// <dominio>/api/payment-webhooks/pp_mercadopago).
//
// Los avisos de Mercado Pago solo traen el número de pago: el adaptador lo vuelve a pedir a la
// API (fuente de verdad) y lo traduce a los eventos que ya entiende el sistema de cobros.
import { createHmac, timingSafeEqual } from 'node:crypto'

const API = 'https://api.mercadopago.com'
export const MERCADOPAGO_PROVIDER_CODE = 'pp_mercadopago'
// Igual que Stripe: el link de pago vence antes de que se libere una reserva (35 minutos).
const CHECKOUT_PAGE_LIFETIME_MS = 31 * 60 * 1000

type CreatePaymentInput = {
  amount: number
  currency: string
  description?: string
  metadata: { site_transaction_id: string }
  successUrl: string
  cancelUrl: string
  idempotencyKey?: string
  customerEmail?: string
}

type PaymentOperationInput = { paymentId: string; amount?: number; idempotencyKey?: string; currency?: string; metadata?: Record<string, string> }
type PaymentWebhookInput = { event: any; headers: Record<string, string> & { __rawBody?: string } }

function token() {
  const value = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim()
  if (!value) throw new Error('Mercado Pago no está configurado (falta MERCADOPAGO_ACCESS_TOKEN)')
  return value
}

async function mp<T = any>(path: string, init: RequestInit & { idempotencyKey?: string } = {}): Promise<T> {
  const { idempotencyKey, ...rest } = init
  const response = await fetch(`${API}${path}`, {
    ...rest,
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
    headers: {
      Authorization: `Bearer ${token()}`,
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {}),
      ...(rest.headers as Record<string, string> | undefined),
    },
  })
  const text = await response.text()
  if (!response.ok) {
    let detail = ''
    try { const body = JSON.parse(text); detail = body?.message || body?.error || '' } catch {}
    throw new Error(`Mercado Pago respondió ${response.status}${detail ? `: ${String(detail).slice(0, 200)}` : ''}`)
  }
  return (text ? JSON.parse(text) : {}) as T
}

const toUnits = (cents: number) => Math.round(cents) / 100
const toCents = (units: unknown) => Math.round(Number(units || 0) * 100)

function notificationUrl(successUrl: string) {
  const explicit = process.env.MERCADOPAGO_NOTIFICATION_URL?.trim()
  if (explicit) return explicit
  try {
    const origin = new URL(successUrl).origin
    // Mercado Pago no acepta direcciones locales: sin https no se piden avisos (se concilia a mano).
    return origin.startsWith('https://') ? `${origin}/api/payment-webhooks/${MERCADOPAGO_PROVIDER_CODE}` : undefined
  } catch {
    return undefined
  }
}

export async function createPaymentFunction({ amount, currency, description, metadata, successUrl, cancelUrl, idempotencyKey, customerEmail }: CreatePaymentInput) {
  const preference = await mp<{ id: string; init_point: string }>('/checkout/preferences', {
    method: 'POST',
    idempotencyKey,
    body: JSON.stringify({
      items: [{ title: description || 'Pago', quantity: 1, unit_price: toUnits(amount), currency_id: currency.toUpperCase() }],
      external_reference: metadata.site_transaction_id,
      metadata,
      back_urls: { success: successUrl, failure: cancelUrl, pending: successUrl },
      auto_return: 'approved',
      notification_url: notificationUrl(successUrl),
      expires: true,
      expiration_date_to: new Date(Date.now() + CHECKOUT_PAGE_LIFETIME_MS).toISOString(),
      ...(customerEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail) ? { payer: { email: customerEmail } } : {}),
    }),
  })
  if (!preference.id || !preference.init_point) throw new Error('Mercado Pago devolvió un pago incompleto')
  return { providerSessionId: preference.id, checkoutUrl: preference.init_point, providerTransactionId: undefined }
}

const STATUS: Record<string, string> = { approved: 'succeeded', authorized: 'requires_capture', pending: 'processing', in_process: 'processing', rejected: 'failed', cancelled: 'canceled', refunded: 'refunded', charged_back: 'refunded' }

export async function getPaymentStatusFunction({ paymentId }: PaymentOperationInput) {
  const payment = await mp(`/v1/payments/${encodeURIComponent(paymentId)}`)
  return { status: STATUS[payment.status] || payment.status, amount: toCents(payment.transaction_amount), currency: String(payment.currency_id || '').toLowerCase(), data: payment }
}

export async function capturePaymentFunction(input: PaymentOperationInput) {
  // Checkout Pro cobra en el momento: "capturar" solo confirma el estado.
  return getPaymentStatusFunction(input)
}

export async function refundPaymentFunction({ paymentId, amount, idempotencyKey }: PaymentOperationInput) {
  const refund = await mp(`/v1/payments/${encodeURIComponent(paymentId)}/refunds`, {
    method: 'POST',
    idempotencyKey,
    body: JSON.stringify(amount ? { amount: toUnits(amount) } : {}),
  })
  return {
    providerRefundId: String(refund.id),
    status: refund.status === 'approved' ? 'succeeded' : refund.status === 'rejected' ? 'failed' : 'pending',
    amount: toCents(refund.amount),
    currency: undefined,
    data: refund,
  }
}

export async function generatePaymentLinkFunction({ paymentId }: PaymentOperationInput) {
  return `https://www.mercadopago.com.ar/activities?q=${encodeURIComponent(paymentId)}`
}

/** Verifica la firma x-signature (si hay MERCADOPAGO_WEBHOOK_SECRET). */
export function validMercadoPagoSignature(headers: Record<string, string>, dataId: string, secret: string) {
  const parts = Object.fromEntries((headers['x-signature'] || '').split(',').map((part) => part.trim().split('=', 2)))
  if (!parts.ts || !parts.v1) return false
  const manifest = `id:${dataId.toLowerCase()};request-id:${headers['x-request-id'] || ''};ts:${parts.ts};`
  const expected = Buffer.from(createHmac('sha256', secret).update(manifest).digest('hex'))
  const given = Buffer.from(String(parts.v1))
  return expected.length === given.length && timingSafeEqual(expected, given)
}

/** Traduce un pago de Mercado Pago al evento que entiende el sistema de cobros (o ignore). */
export function mapMercadoPagoPayment(payment: any) {
  const transactionId = String(payment?.external_reference || payment?.metadata?.site_transaction_id || '')
  const status = String(payment?.status || '')
  const type =
    status === 'approved' ? 'payment_intent.succeeded'
      : status === 'rejected' ? 'payment_intent.payment_failed'
        : status === 'cancelled' ? 'payment_intent.canceled'
          : null
  if (!type || !transactionId) return { ignore: true as const, reason: `estado ${status || 'desconocido'}` }
  const updated = Date.parse(payment.date_last_updated || payment.date_approved || payment.date_created || '') || Date.now()
  return {
    ignore: false as const,
    isValid: true,
    type,
    event: { id: `mp:${payment.id}:${status}`, type, created: Math.floor(updated / 1000) },
    resource: {
      object: 'payment_intent',
      id: String(payment.id),
      amount_received: toCents(payment.transaction_amount),
      status: STATUS[status],
      metadata: { site_transaction_id: transactionId },
    },
  }
}

export async function handleWebhookFunction({ event, headers }: PaymentWebhookInput) {
  const topic = String(event?.type || event?.topic || '')
  const dataId = String(event?.data?.id || '')
  if (topic !== 'payment' || !/^\d+$/.test(dataId)) return { ignore: true, reason: 'aviso que no es de un pago' }
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim()
  if (secret && !validMercadoPagoSignature(headers, dataId, secret)) throw new Error('Firma de Mercado Pago inválida')
  const payment = await mp(`/v1/payments/${dataId}`)
  return mapMercadoPagoPayment(payment)
}
