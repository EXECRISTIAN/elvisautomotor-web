// Cambia el token del proveedor anti-spam por una cookie firmada. Módulo integrations.captcha.
import { NextResponse } from 'next/server'

import { disabledApiResponse } from '@/features/site'
import { captchaActive, verifyCaptchaToken } from '@/features/integrations/captcha/server'
import { HUMAN_COOKIE, HUMAN_COOKIE_MAX_AGE, issueHumanToken } from '@/features/integrations/captcha/token'

export async function POST(request: Request) {
  const disabled = disabledApiResponse(new URL(request.url).pathname)
  if (disabled) return disabled
  if (!captchaActive()) return NextResponse.json({ ok: true, required: false })
  const body = (await request.json().catch(() => null)) as { token?: unknown } | null
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || null
  if (typeof body?.token !== 'string' || !(await verifyCaptchaToken(body.token, ip))) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  const response = NextResponse.json({ ok: true })
  response.cookies.set(HUMAN_COOKIE, issueHumanToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: HUMAN_COOKIE_MAX_AGE,
  })
  return response
}
