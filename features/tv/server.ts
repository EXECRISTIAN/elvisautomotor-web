import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

import { keystoneContext } from '@/features/keystone/context'
import { cleanManifest, cleanTvSettings, TV_DEFAULTS, type TvManifest, type TvSettings } from './options'

// Servidor de las pantallas Smart TV: vinculación, configuración de cada TV y el punto de
// configuración automática. Sin tareas programadas: todo se resuelve cuando el TV consulta.

export const TV_API_VERSION = 1
const PAIR_MINUTES = 15

const sha = (value: string) => createHash('sha256').update(value).digest('hex')
const prisma = () => keystoneContext.sudo().prisma as any

export function sameHash(plain: string, hash: string | null | undefined) {
  if (!plain || !hash) return false
  const a = Buffer.from(sha(plain)); const b = Buffer.from(hash)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** CORS abierto: el asistente del TV corre desde la app (otro origen). Solo usa tokens, nunca cookies. */
export const TV_CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '600',
}

export function tvJson(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { ...TV_CORS, 'Cache-Control': 'no-store' } })
}

export function tvError(status: number, code: string, message: string) {
  return tvJson({ error: { code, message } }, status)
}

/** IP del TV según el último proxy (el valor que agrega el proxy más cercano, no el que manda el cliente). */
export function clientIp(req: Request) {
  const forwarded = req.headers.get('x-forwarded-for')
  const last = forwarded?.split(',').map((s) => s.trim()).filter(Boolean).at(-1)
  return (last || req.headers.get('x-real-ip') || '').replace(/^::ffff:/, '').slice(0, 60)
}

export function isPrivateIp(ip: string) {
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|::1$|fc|fd|fe80)/i.test(ip)
}

async function totemConfigRow() {
  return prisma().totemConfig.findFirst({ select: { tvAutoApprove: true, tvAppUpdates: true, tvManifestUrl: true } }).catch(() => null)
}

// ---------------------------------------------------------------------------------------------
// Vinculación

function newPairCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, '0')
}

export type PairRequest = { deviceId: string; secret: string; platform?: string; model?: string; appVersion?: string; name?: string }

/**
 * El TV pide vincularse. Devuelve un código para ingresar en el panel o, si está permitido y el TV
 * está en la red local, lo deja activo directamente.
 */
export async function requestPairing(input: PairRequest, ip: string) {
  const deviceId = String(input.deviceId || '').trim()
  const secret = String(input.secret || '')
  if (!/^[A-Za-z0-9_-]{16,80}$/.test(deviceId) || secret.length < 24 || secret.length > 200) throw Object.assign(new Error('Datos del TV inválidos.'), { status: 400 })
  const db = prisma()
  const existing = await db.tvScreen.findUnique({ where: { deviceId } })
  if (existing && !sameHash(secret, existing.pairSecretHash)) throw Object.assign(new Error('Este TV ya está registrado con otra clave. Borralo en el panel para volver a vincularlo.'), { status: 409 })
  if (existing?.status === 'disabled') throw Object.assign(new Error('Esta pantalla está desactivada en el panel.'), { status: 403 })

  const config = await totemConfigRow()
  const autoApprove = Boolean(config?.tvAutoApprove) && isPrivateIp(ip)
  const info = {
    platform: String(input.platform || 'browser').slice(0, 30),
    model: String(input.model || '').slice(0, 80),
    appVersion: String(input.appVersion || '').slice(0, 30),
    lastIp: ip,
    lastSeenAt: new Date(),
  }
  if (existing?.status === 'active') return { status: 'active' as const, screenId: existing.id }

  const code = newPairCode()
  const expires = new Date(Date.now() + PAIR_MINUTES * 60_000)
  const data = { ...info, pairCode: code, pairExpiresAt: expires, status: autoApprove ? 'active' : 'pending' }
  const screen = existing
    ? await db.tvScreen.update({ where: { id: existing.id }, data })
    : await db.tvScreen.create({ data: { ...data, deviceId, pairSecretHash: sha(secret), name: String(input.name || '').trim().slice(0, 60) || `TV ${code.slice(-3)}` } })
  return autoApprove ? { status: 'active' as const, screenId: screen.id } : { status: 'pending' as const, code, expiresAt: expires.toISOString() }
}

/** El TV pregunta si ya lo aprobaron. Si está activo, se le entrega su clave (una sola vez por pedido). */
export async function pairingStatus(deviceId: string, secret: string) {
  const db = prisma()
  const screen = await db.tvScreen.findUnique({ where: { deviceId: String(deviceId || '') } })
  if (!screen || !sameHash(String(secret || ''), screen.pairSecretHash)) return { status: 'unknown' as const }
  if (screen.status === 'disabled') return { status: 'disabled' as const }
  if (screen.status !== 'active') {
    const expired = screen.pairExpiresAt && new Date(screen.pairExpiresAt).getTime() < Date.now()
    return { status: expired ? 'expired' as const : 'pending' as const }
  }
  // Clave nueva en cada vinculación: la anterior deja de servir.
  const token = `tvt_${randomBytes(24).toString('base64url')}`
  await db.tvScreen.update({ where: { id: screen.id }, data: { tokenHash: sha(token), pairCode: '', pairExpiresAt: null } })
  return { status: 'active' as const, token, screenId: screen.id }
}

/** Desde el panel: aprobar el TV que muestra este código. */
export async function approvePairCode(code: string) {
  const clean = String(code || '').replace(/\D/g, '')
  if (clean.length !== 6) return null
  const db = prisma()
  const screen = await db.tvScreen.findFirst({ where: { pairCode: clean, status: 'pending', pairExpiresAt: { gt: new Date() } } })
  if (!screen) return null
  return db.tvScreen.update({ where: { id: screen.id }, data: { status: 'active' }, select: { id: true, name: true } })
}

// ---------------------------------------------------------------------------------------------
// Configuración del TV

export async function screenFromRequest(req: Request) {
  const header = req.headers.get('authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : new URL(req.url).searchParams.get('k') || ''
  if (!/^tvt_[A-Za-z0-9_-]{20,}$/.test(token)) return null
  const screen = await prisma().tvScreen.findFirst({ where: { tokenHash: sha(token) } })
  return screen && screen.status === 'active' ? screen : null
}

export function screenSettings(screen: any): TvSettings {
  return cleanTvSettings({
    name: screen.name,
    view: screen.view,
    orientation: screen.orientation,
    theme: screen.theme,
    colors: { bg: screen.colorBg, panel: screen.colorPanel, text: screen.colorText, accent: screen.colorAccent },
    backgroundMode: screen.backgroundMode,
    backgroundUrl: screen.backgroundUrl,
    backgroundDim: screen.backgroundDim,
    overscan: screen.overscan,
    followAuto: screen.followAuto,
    updates: { auto: screen.updAuto, everyHours: screen.updEveryHours, when: screen.updWhen, from: screen.updFrom, to: screen.updTo },
  })
}

export function settingsToRow(settings: TvSettings) {
  return {
    name: settings.name,
    view: settings.view,
    orientation: settings.orientation,
    theme: settings.theme,
    colorBg: settings.colors.bg,
    colorPanel: settings.colors.panel,
    colorText: settings.colors.text,
    colorAccent: settings.colors.accent,
    backgroundMode: settings.backgroundMode,
    backgroundUrl: settings.backgroundUrl,
    backgroundDim: settings.backgroundDim,
    overscan: settings.overscan,
    followAuto: settings.followAuto,
    updAuto: settings.updates.auto,
    updEveryHours: settings.updates.everyHours,
    updWhen: settings.updates.when,
    updFrom: settings.updates.from,
    updTo: settings.updates.to,
  }
}

export function backgroundUrlFor(screen: any, origin = '') {
  if (screen.backgroundMode === 'upload' && screen.backgroundData) return `${origin}/api/tv/background/${screen.id}?v=${screen.configVersion}`
  if (screen.backgroundMode === 'url' && screen.backgroundUrl) return screen.backgroundUrl
  return ''
}

/** Lo que recibe el TV en cada consulta. */
export async function devicePayload(screen: any, origin: string) {
  const settings = screenSettings(screen)
  const config = await totemConfigRow()
  return {
    apiVersion: TV_API_VERSION,
    screen: { id: screen.id, configVersion: screen.configVersion, ...settings, hasUpload: Boolean(screen.backgroundData), backgroundImage: backgroundUrlFor(screen, origin) },
    // enabled: interruptor general del panel. policy: cuándo se actualiza esta pantalla. webBuild: versión
    // publicada de la pantalla web (si cambia, el TV se recarga según la política).
    updates: { enabled: config?.tvAppUpdates !== false, manifestUrl: `${origin}/api/tv/manifest`, policy: settings.updates, webBuild: process.env.ELVIS_APP_BUILD || 'dev' },
    serverTime: new Date().toISOString(),
  }
}

/** Registra la conexión (como mucho una escritura por minuto) y aplica la configuración automática. */
export async function touchScreen(screen: any, req: Request, info: { appVersion?: string | null; model?: string | null }) {
  const db = prisma()
  const data: Record<string, unknown> = {}
  if (!screen.lastSeenAt || Date.now() - new Date(screen.lastSeenAt).getTime() > 60_000) {
    data.lastSeenAt = new Date()
    data.lastIp = clientIp(req)
  }
  if (info.appVersion && info.appVersion !== screen.appVersion) data.appVersion = String(info.appVersion).slice(0, 30)
  if (info.model && info.model !== screen.model) data.model = String(info.model).slice(0, 80)

  // Configuración automática del punto de configuración (si la pantalla la sigue).
  if (screen.followAuto) {
    const manifest = await loadManifest()
    const auto = manifest?.config
    if (auto && auto.version !== screen.autoConfigVersion) {
      const next = cleanTvSettings({ ...auto, name: undefined }, screenSettings(screen))
      Object.assign(data, settingsToRow(next), { autoConfigVersion: auto.version, configVersion: Number(screen.configVersion || 0) + 1 })
    }
  }
  if (!Object.keys(data).length) return screen
  return db.tvScreen.update({ where: { id: screen.id }, data })
}

export async function updateScreenFromTv(screen: any, input: Record<string, any>) {
  const next = cleanTvSettings(input, screenSettings(screen))
  // Si el TV pide "imagen subida" pero no hay ninguna, queda sin imagen.
  if (next.backgroundMode === 'upload' && !screen.backgroundData) next.backgroundMode = 'none'
  if (next.backgroundMode === 'url' && !next.backgroundUrl) next.backgroundMode = 'none'
  return prisma().tvScreen.update({ where: { id: screen.id }, data: { ...settingsToRow(next), configVersion: Number(screen.configVersion || 0) + 1 } })
}

// ---------------------------------------------------------------------------------------------
// Punto de configuración automática (un JSON que se define más adelante)

let cache: { url: string; at: number; value: TvManifest | null; error: string } | null = null
const CACHE_MS = 5 * 60_000

export async function fetchManifest(url: string): Promise<{ manifest: TvManifest | null; error: string }> {
  try {
    const { assertDeliverableUrl } = await import('@/features/webhooks/urlSafety')
    await assertDeliverableUrl(url)
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } })
    if (!response.ok) return { manifest: null, error: `El punto de configuración respondió ${response.status}.` }
    const text = await response.text()
    if (text.length > 200_000) return { manifest: null, error: 'El archivo es demasiado grande.' }
    const manifest = cleanManifest(JSON.parse(text))
    return manifest ? { manifest, error: '' } : { manifest: null, error: 'El archivo no tiene el formato esperado.' }
  } catch (error) {
    return { manifest: null, error: error instanceof Error ? (error.name === 'TimeoutError' ? 'No respondió a tiempo.' : error.message) : 'No se pudo leer.' }
  }
}

/** Lee el punto de configuración (con caché de 5 minutos). null si no está configurado todavía. */
export async function loadManifest(force = false): Promise<TvManifest | null> {
  const config = await totemConfigRow()
  const url = String(config?.tvManifestUrl || '').trim()
  if (!url) return null
  if (!force && cache && cache.url === url && Date.now() - cache.at < CACHE_MS) return cache.value
  const { manifest, error } = await fetchManifest(url)
  cache = { url, at: Date.now(), value: manifest, error }
  return manifest
}

export function lastManifestError() {
  return cache?.error ?? ''
}

/** Lo que consulta la app del TV para saber si hay una versión nueva o una configuración nueva. */
export async function publicManifest(): Promise<TvManifest & { updatesEnabled: boolean }> {
  const config = await totemConfigRow()
  const manifest = (await loadManifest()) ?? {}
  return { ...manifest, app: config?.tvAppUpdates === false ? undefined : manifest.app, updatesEnabled: config?.tvAppUpdates !== false }
}

export { TV_DEFAULTS }
