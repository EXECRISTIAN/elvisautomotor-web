import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

// Los webhooks solo van a servicios públicos por HTTPS: nunca a la red interna del servidor.

function privateAddress(address: string) {
  const ip = address.toLowerCase().replace(/^::ffff:/, '')
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number)
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
  }
  return ip === '::1' || ip === '::' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80')
}

/** Solo para desarrollo: WEBHOOKS_ALLOW_LOCAL=true permite http://localhost. Nunca en producción. */
function localAllowed(url: URL) {
  return process.env.NODE_ENV !== 'production' && process.env.WEBHOOKS_ALLOW_LOCAL === 'true' &&
    (url.hostname === 'localhost' || url.hostname === '127.0.0.1')
}

/** Devuelve un mensaje de error para el panel, o null si la URL es aceptable. */
export function webhookUrlProblem(raw: unknown): string | null {
  let url: URL
  try { url = new URL(String(raw || '').trim()) } catch { return 'La dirección no es válida.' }
  if (localAllowed(url)) return null
  if (url.protocol !== 'https:') return 'La dirección tiene que empezar con https://'
  if (url.username || url.password) return 'La dirección no puede llevar usuario ni contraseña.'
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase()
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return 'Tiene que ser un servicio público de internet.'
  if (isIP(host) && privateAddress(host)) return 'Tiene que ser un servicio público de internet.'
  return null
}

/** Revisa además a qué IP apunta el nombre, justo antes de enviar. */
export async function assertDeliverableUrl(raw: string) {
  const problem = webhookUrlProblem(raw)
  if (problem) throw new Error(problem)
  if (localAllowed(new URL(raw))) return
  const host = new URL(raw).hostname.replace(/^\[|\]$/g, '')
  if (isIP(host)) return
  const addresses = await lookup(host, { all: true })
  if (!addresses.length || addresses.some((a) => privateAddress(a.address))) throw new Error('La dirección apunta a una red privada.')
}
