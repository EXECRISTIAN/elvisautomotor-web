import {
  backgroundUrlFor, clientIp, devicePayload, pairingStatus, publicManifest, requestPairing, screenFromRequest,
  touchScreen, TV_API_VERSION, TV_CORS, tvError, tvJson, updateScreenFromTv,
} from '@/features/tv/server'
import { keystoneContext } from '@/features/keystone/context'
import { site } from '@/features/site'
import { disabledApiResponse } from '@/features/site'

// API de las pantallas Smart TV (app de Android TV y navegadores):
//   GET  /api/tv/hello            → para que el TV encuentre el sistema en la red
//   POST /api/tv/pair             → pedir vinculación (devuelve un código o queda activo)
//   POST /api/tv/pair/status      → ¿ya me aprobaron? (entrega la clave del TV)
//   GET  /api/tv/device           → configuración de esta pantalla (y registra la conexión)
//   PATCH /api/tv/device          → cambios hechos desde el TV (orientación, tema, nombre…)
//   GET  /api/tv/manifest         → versión nueva de la app y configuración automática
//   GET  /api/tv/background/:id   → imagen de fondo subida desde el panel

export const dynamic = 'force-dynamic'

function originOf(req: Request) {
  const url = new URL(req.url)
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || url.host
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0] || url.protocol.replace(':', '')
  return `${proto}://${host}`
}

async function body(req: Request) {
  try { return await req.json() } catch { return {} }
}

async function handle(req: Request, path: string[]) {
  const method = req.method.toUpperCase()
  const route = path.join('/')
  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: TV_CORS })

  if (route === 'hello' && method === 'GET') {
    return tvJson({ app: 'plataforma-tv', name: site.brand.name, apiVersion: TV_API_VERSION, pairing: true, server: originOf(req) })
  }

  if (route === 'pair' && method === 'POST') {
    const result = await requestPairing(await body(req), clientIp(req))
    return tvJson(result)
  }

  if (route === 'pair/status' && method === 'POST') {
    const input = await body(req)
    return tvJson(await pairingStatus(input.deviceId, input.secret))
  }

  if (route === 'device') {
    const screen = await screenFromRequest(req)
    if (!screen) return tvError(401, 'NOT_PAIRED', 'Esta pantalla no está vinculada o fue desactivada. Volvé a vincularla.')
    if (method === 'GET') {
      const url = new URL(req.url)
      const fresh = await touchScreen(screen, req, { appVersion: url.searchParams.get('app'), model: url.searchParams.get('model') })
      return tvJson(await devicePayload(fresh, originOf(req)))
    }
    if (method === 'PATCH') {
      const updated = await updateScreenFromTv(screen, await body(req))
      return tvJson(await devicePayload(updated, originOf(req)))
    }
  }

  if (route === 'manifest' && method === 'GET') return tvJson(await publicManifest())

  if (path[0] === 'background' && path[1] && method === 'GET') {
    const screen = await (keystoneContext.sudo().prisma as any).tvScreen.findUnique({ where: { id: path[1] }, select: { id: true, backgroundMode: true, backgroundData: true, backgroundMime: true, backgroundUrl: true, configVersion: true } }).catch(() => null)
    if (!screen || screen.backgroundMode !== 'upload' || !backgroundUrlFor(screen)) return new Response('Not found', { status: 404 })
    const image = Buffer.from(screen.backgroundData, 'base64')
    return new Response(image, {
      headers: { ...TV_CORS, 'Content-Type': screen.backgroundMime || 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
    })
  }

  return tvError(404, 'NOT_FOUND', 'Esa ruta no existe.')
}

async function entry(req: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const disabled = disabledApiResponse(new URL(req.url).pathname)
  if (disabled) return disabled
  const { path = [] } = await params
  try {
    return await handle(req, path)
  } catch (error) {
    const status = (error as any)?.status
    if (status) return tvError(status, 'BAD_REQUEST', (error as Error).message)
    console.error('TV API error:', error instanceof Error ? error.message : error)
    return tvError(500, 'INTERNAL', 'Error interno.')
  }
}

export { entry as GET, entry as POST, entry as PATCH, entry as OPTIONS }
