import { test } from 'node:test'
import assert from 'node:assert/strict'

import { buildSystemPrompt, createRateLimiter, parseMessages } from '../features/integrations/assistant/rules'
import { isValidHumanToken, issueHumanToken } from '../features/integrations/captcha/token'
import { mapMercadoPagoPayment, validMercadoPagoSignature } from '../features/integrations/payment/mercadopago'
import { createHmac } from 'node:crypto'

test('cookie anti-spam: firmada, vence y no se puede falsificar', () => {
  process.env.SESSION_SECRET = 'secreto-de-prueba'
  const now = Date.now()
  const token = issueHumanToken(now)
  assert.equal(isValidHumanToken(token, now), true)
  assert.equal(isValidHumanToken(token, now + 31 * 60 * 1000), false)
  const [expires] = token.split('.')
  assert.equal(isValidHumanToken(`${Number(expires) + 9999}.${token.split('.')[1]}`, now), false)
  assert.equal(isValidHumanToken('', now), false)
  assert.equal(isValidHumanToken('basura', now), false)
})

test('asistente: valida mensajes y recorta el historial', () => {
  assert.equal(parseMessages(null), null)
  assert.equal(parseMessages({ messages: [] }), null)
  assert.equal(parseMessages({ messages: [{ role: 'system', content: 'x' }] }), null)
  assert.equal(parseMessages({ messages: [{ role: 'user', content: 'hola' }, { role: 'assistant', content: 'hola' }] }), null)
  const long = parseMessages({ messages: [{ role: 'user', content: 'a'.repeat(5000) }] })
  assert.equal(long?.[0].content.length, 800)
  const many = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }))
  many.push({ role: 'user', content: 'última' })
  const parsed = parseMessages({ messages: many })!
  assert.ok(parsed.length <= 16)
  assert.equal(parsed[0].role, 'user')
  assert.equal(parsed.at(-1)?.content, 'última')
})

test('asistente: límite por visitante', () => {
  const allow = createRateLimiter(2, 1000)
  assert.equal(allow('ip', 0), true)
  assert.equal(allow('ip', 10), true)
  assert.equal(allow('ip', 20), false)
  assert.equal(allow('otra', 20), true)
  assert.equal(allow('ip', 1500), true)
})

test('asistente: instrucciones con datos del negocio y sin inventar', () => {
  const prompt = buildSystemPrompt({
    siteName: 'Autos X', description: 'Concesionaria.', assistantName: 'Ana', instructions: 'Tono formal.',
    business: { phone: '011 1234', hours: ['Lunes a viernes: 9 a 18'], currency: 'ARS' },
    vehicles: [{ line: '2020 · Toyota · Corolla' }], totalVehicles: 5,
    pages: [{ path: '/inventory', label: 'Autos' }],
  })
  for (const part of ['Ana', 'Autos X', 'Tono formal.', '011 1234', 'Corolla', '/inventory', 'No inventes', 'Hay 5 vehículos']) assert.ok(prompt.includes(part), part)
})

test('Mercado Pago: traduce estados y descarta los que no cambian el cobro', () => {
  const approved = mapMercadoPagoPayment({ id: 123, status: 'approved', external_reference: 'tx1', transaction_amount: 1500.5, date_last_updated: '2026-01-01T00:00:00Z' })
  assert.equal(approved.ignore, false)
  if (!approved.ignore) {
    assert.equal(approved.type, 'payment_intent.succeeded')
    assert.equal(approved.resource.amount_received, 150050)
    assert.equal(approved.resource.metadata.site_transaction_id, 'tx1')
    assert.equal(approved.resource.id, '123')
    assert.equal(approved.event.id, 'mp:123:approved')
  }
  assert.equal(mapMercadoPagoPayment({ id: 1, status: 'rejected', external_reference: 't' }).ignore ? '' : 'payment_intent.payment_failed', 'payment_intent.payment_failed')
  assert.equal(mapMercadoPagoPayment({ id: 1, status: 'pending', external_reference: 't' }).ignore, true)
  assert.equal(mapMercadoPagoPayment({ id: 1, status: 'approved' }).ignore, true)
})

test('Mercado Pago: firma de avisos', () => {
  const ts = '1700000000'
  const manifest = `id:123;request-id:req-1;ts:${ts};`
  const v1 = createHmac('sha256', 'clave').update(manifest).digest('hex')
  const headers = { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': 'req-1' }
  assert.equal(validMercadoPagoSignature(headers, '123', 'clave'), true)
  assert.equal(validMercadoPagoSignature(headers, '124', 'clave'), false)
  assert.equal(validMercadoPagoSignature(headers, '123', 'otra'), false)
  assert.equal(validMercadoPagoSignature({}, '123', 'clave'), false)
})

test('registro: muestra qué falta sin revelar secretos', async () => {
  process.env.STRIPE_SECRET_KEY = 'sk_live_NO_DEBE_APARECER'
  delete process.env.STRIPE_WEBHOOK_SECRET
  delete process.env.MERCADOPAGO_ACCESS_TOKEN
  const { integrationStatuses } = await import('../features/integrations/registry')
  const statuses = integrationStatuses()
  assert.ok(!JSON.stringify(statuses).includes('NO_DEBE_APARECER'))
  const stripe = statuses.find((s) => s.id === 'stripe')!
  assert.equal(stripe.configured, false)
  assert.deepEqual(stripe.missing, ['STRIPE_WEBHOOK_SECRET (.env)'])
  const mp = statuses.find((s) => s.id === 'mercadopago')!
  assert.deepEqual(mp.missing, ['MERCADOPAGO_ACCESS_TOKEN (.env)'])
  for (const s of statuses) assert.equal(s.active, s.enabled && s.configured)
  // El asistente viene apagado por defecto (gasta créditos de IA).
  assert.equal(statuses.find((s) => s.id === 'ai-assistant')!.enabled, false)
})
