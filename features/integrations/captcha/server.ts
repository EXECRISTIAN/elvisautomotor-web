// Anti-spam del lado del servidor: verifica el token del proveedor y decide si un envío
// público necesita la cookie de verificación. Si el módulo está apagado o incompleto, no exige nada.
import { site } from '@/features/site'
import { captchaPublicConfig } from '../site/config'
import { HUMAN_COOKIE, isValidHumanToken } from './token'

export function captchaActive() {
  return Boolean(captchaPublicConfig() && process.env.CAPTCHA_SECRET_KEY?.trim())
}

const VERIFY_URL = {
  turnstile: 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
  recaptcha: 'https://www.google.com/recaptcha/api/siteverify',
} as const

/** true si el proveedor confirma el token. Nunca lanza: ante un error del servicio responde false. */
export async function verifyCaptchaToken(token: string, ip?: string | null) {
  const provider = site.integrations.captcha.provider
  if (!provider || !token || token.length > 4096) return false
  const body = new URLSearchParams({ secret: process.env.CAPTCHA_SECRET_KEY || '', response: token })
  if (ip) body.set('remoteip', ip)
  try {
    const response = await fetch(VERIFY_URL[provider], { method: 'POST', body, signal: AbortSignal.timeout(8000) })
    const result = (await response.json()) as { success?: boolean; score?: number }
    if (!result.success) return false
    // reCAPTCHA v3 devuelve un puntaje (0 = robot, 1 = persona).
    return provider !== 'recaptcha' || (result.score ?? 0) >= 0.5
  } catch {
    return false
  }
}

/** Para acciones del servidor: mensaje de error si falta la verificación, o null si se puede seguir. */
export async function captchaProblem(): Promise<string | null> {
  if (!captchaActive()) return null
  const { cookies } = await import('next/headers')
  const store = await cookies()
  return isValidHumanToken(store.get(HUMAN_COOKIE)?.value)
    ? null
    : 'No pudimos verificar el envío. Espera unos segundos y vuelve a intentarlo (si sigue, recarga la página).'
}
