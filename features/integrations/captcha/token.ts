// Cookie firmada que prueba que el navegador pasó la verificación anti-spam (vence a los 30 min).
// Sin dependencias de Next: se puede probar aparte.
import { createHmac, timingSafeEqual } from 'node:crypto'

export const HUMAN_COOKIE = 'site_human'
export const HUMAN_COOKIE_MAX_AGE = 30 * 60

function secret() {
  return `captcha:${process.env.SESSION_SECRET || process.env.CAPTCHA_SECRET_KEY || ''}`
}

function sign(payload: string) {
  return createHmac('sha256', secret()).update(payload).digest('base64url')
}

export function issueHumanToken(now = Date.now()) {
  const expires = String(Math.floor(now / 1000) + HUMAN_COOKIE_MAX_AGE)
  return `${expires}.${sign(expires)}`
}

export function isValidHumanToken(value: string | undefined | null, now = Date.now()) {
  if (!value) return false
  const [expires, mac] = value.split('.')
  if (!/^\d+$/.test(expires || '') || !mac) return false
  if (Number(expires) * 1000 < now) return false
  const expected = Buffer.from(sign(expires))
  const given = Buffer.from(mac)
  return expected.length === given.length && timingSafeEqual(expected, given)
}
