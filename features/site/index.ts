// Motor de la configuración del sitio: lee site.config.ts, aplica SITE_FEATURES y
// responde qué módulos están encendidos y a qué módulo pertenece cada ruta.
// Funciona igual en el servidor, en el navegador (SITE_FEATURES se fija al compilar
// desde next.config.ts) y en Keystone.

import siteConfig from '../../site.config'
import type { FeatureGroup, FeatureKey, SiteConfig, SiteFeatures } from './types'

export type { FeatureKey, SiteConfig } from './types'

/** Aplica "+grupo.modulo,-grupo.modulo,-grupo.*" sobre los módulos del archivo. */
export function resolveFeatures(base: SiteFeatures, spec: string | undefined): SiteFeatures {
  const out = Object.fromEntries(
    Object.entries(base).map(([group, mods]) => [group, { ...(mods as Record<string, boolean>) }]),
  ) as unknown as SiteFeatures
  for (const raw of (spec || '').split(/[\s,]+/)) {
    const token = raw.trim()
    if (!token) continue
    const on = !token.startsWith('-')
    const [group, mod] = token.replace(/^[+-]/, '').split('.')
    const target = (out as unknown as Record<string, Record<string, boolean>>)[group]
    if (!target) continue
    if (mod === '*' || !mod) for (const key of Object.keys(target)) target[key] = on
    else if (mod in target) target[mod] = on
  }
  return out
}

export const site: SiteConfig = {
  ...siteConfig,
  features: resolveFeatures(siteConfig.features, process.env.SITE_FEATURES),
}

export function isEnabled(key: FeatureKey): boolean {
  const [group, mod] = key.split('.') as [FeatureGroup, string]
  return Boolean((site.features[group] as Record<string, boolean>)[mod])
}

/** Ruta → módulo. Gana el prefijo más largo. Las rutas sin módulo siempre están disponibles. */
export const ROUTE_FEATURES: [prefix: string, key: FeatureKey][] = [
  // Sitio público
  ['/inventory', 'storefront.inventory'],
  ['/ofertas', 'storefront.offers'],
  ['/financing', 'storefront.financing'],
  ['/precalificador', 'storefront.precalificador'],
  ['/trade-in', 'storefront.tradeIn'],
  ['/test-drive', 'storefront.testDrive'],
  ['/service', 'storefront.service'],
  ['/compare', 'storefront.compare'],
  ['/nosotros', 'storefront.about'],
  ['/contact', 'storefront.contact'],
  ['/account', 'storefront.account'],
  ['/terminos', 'storefront.terms'],
  ['/photo-credits', 'storefront.photoCredits'],
  ['/panel', 'storefront.localPanel'],
  ['/payment', 'integrations.onlinePayments'],
  // Aplicaciones
  ['/totem', 'apps.totem'],
  ['/tv', 'apps.tv'],
  ['/tv-app', 'apps.tv'],
  ['/movil', 'apps.mobile'],
  ['/club', 'apps.club'],
  // API
  ['/api/totem', 'apps.totem'],
  ['/api/tv', 'apps.tv'],
  ['/api/movil', 'apps.mobile'],
  ['/api/v1', 'integrations.publicApi'],
  ['/api/completion', 'integrations.ai'],
  ['/api/asistente', 'integrations.aiAssistant'],
  ['/api/captcha', 'integrations.captcha'],
  ['/api/health', 'integrations.healthCheck'],
  ['/api/mcp-transport', 'integrations.ai'],
  ['/api/payment-webhooks', 'integrations.onlinePayments'],
  // Panel
  ['/dashboard/platform/overview', 'platform.overview'],
  ['/dashboard/platform/vehicles', 'platform.vehicles'],
  ['/dashboard/platform/deals', 'platform.deals'],
  ['/dashboard/platform/analytics', 'platform.analytics'],
  ['/dashboard/platform/crm', 'platform.crm'],
  ['/dashboard/platform/test-drives', 'platform.testDrives'],
  ['/dashboard/platform/trade-ins', 'platform.tradeIns'],
  ['/dashboard/progressive-offers', 'platform.progressiveOffers'],
  ['/dashboard/platform/totem', 'apps.totem'],
  ['/dashboard/platform/customers', 'platform.customers'],
  ['/dashboard/platform/finance', 'platform.finance'],
  ['/dashboard/banks', 'platform.banks'],
  ['/dashboard/financing-plans', 'platform.financingPlans'],
  ['/dashboard/platform/delivery', 'platform.delivery'],
  ['/dashboard/platform/payments', 'platform.payments'],
  ['/dashboard/platform/accounting', 'platform.accounting'],
  ['/dashboard/platform/service', 'platform.service'],
  ['/dashboard/platform/parts', 'platform.parts'],
  ['/dashboard/platform/users', 'platform.users'],
  ['/dashboard/platform/organization', 'platform.organization'],
  ['/dashboard/platform/catalog', 'platform.catalog'],
  ['/dashboard/platform/reports', 'platform.reports'],
  ['/dashboard/platform/integrations', 'platform.integrations'],
  ['/dashboard/platform/api-keys', 'platform.apiKeys'],
]

function matches(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`) || pathname.startsWith(`${prefix}.`)
}

export function featureForPath(pathname: string): FeatureKey | null {
  let best: [string, FeatureKey] | null = null
  for (const entry of ROUTE_FEATURES) {
    if (matches(pathname, entry[0]) && (!best || entry[0].length > best[0].length)) best = entry
  }
  return best ? best[1] : null
}

/** true si la ruta (o el enlace) lleva a un módulo encendido. */
export function isPathEnabled(pathname: string): boolean {
  const key = featureForPath(pathname.split(/[?#]/)[0])
  return key ? isEnabled(key) : true
}

/** Para route handlers de /api: 404 si el módulo está apagado. */
export function disabledApiResponse(pathname: string): Response | null {
  return isPathEnabled(pathname) ? null : Response.json({ error: 'No encontrado' }, { status: 404 })
}

/** Enlace a Google Maps: el de la config o la búsqueda por dirección. */
export function mapsHref(address: string): string {
  if (site.contact.mapsUrl) return site.contact.mapsUrl
  return address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : ''
}

/** Origen público sin barra final. */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || site.domain.url).replace(/\/+$/, '')
}
