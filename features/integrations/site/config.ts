// Qué integraciones del sitio público corresponde cargar. Sin secretos: se puede usar en el
// navegador. Cada función responde por un solo módulo.
import { isEnabled, site } from '@/features/site'
import type { AnalyticsIds } from '@/features/site/types'

const clean = (value: string) => (value || '').trim()

export function analyticsIds(): AnalyticsIds | null {
  if (!isEnabled('integrations.analytics')) return null
  const raw = site.integrations.analytics
  const ids = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, clean(value)])) as AnalyticsIds
  if (!ids.umamiSrc) ids.umamiId = ''
  return Object.values(ids).some(Boolean) ? ids : null
}

/** Servicios que usan cookies y necesitan permiso cuando el aviso de cookies está encendido. */
export function usesCookies(ids: AnalyticsIds | null) {
  return Boolean(ids && (ids.ga4 || ids.gtm || ids.metaPixel || ids.clarity))
}

export function needsCookieConsent() {
  return isEnabled('integrations.cookieConsent') && usesCookies(analyticsIds())
}

export function captchaPublicConfig() {
  const { provider, siteKey } = site.integrations.captcha
  if (!isEnabled('integrations.captcha') || !provider || !clean(siteKey)) return null
  return { provider, siteKey: clean(siteKey) }
}

export function chatWidgetConfig() {
  const { provider, id } = site.integrations.chatWidget
  if (!isEnabled('integrations.chatWidget') || !provider || !clean(id)) return null
  return { provider, id: clean(id) }
}

export function customHeadHtml() {
  return isEnabled('integrations.customScripts') ? clean(site.integrations.customHead) : ''
}

export function assistantPublicConfig() {
  if (!isEnabled('integrations.aiAssistant')) return null
  const { name, greeting } = site.integrations.aiAssistant
  return { name: clean(name) || 'Asistente', greeting: clean(greeting) }
}
