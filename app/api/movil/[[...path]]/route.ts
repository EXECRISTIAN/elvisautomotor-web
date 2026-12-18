import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'

import { keystoneClient } from '@/features/dashboard/lib/keystoneClient'
import { movilApplyChanges, movilSync, movilViewer } from '@/features/movil/server'
import { MOVIL_API_VERSION, type MChange } from '@/features/movil/types'
import { disabledApiResponse } from '@/features/site'

// API de la app del celular (/movil):
//   GET  /api/movil/version          → versión publicada (la app se actualiza sola cuando cambia)
//   GET  /api/movil/sync?since=&ref= → clientes y consultas (todo o lo cambiado desde `since`)
//   POST /api/movil/cambios          → cambios hechos en el teléfono, en orden
//   POST /api/movil/ingresar         → iniciar sesión
//   POST /api/movil/salir            → cerrar sesión
// Los POST exigen el encabezado x-site-movil: un sitio ajeno no puede mandarlo sin permiso (CORS).

export const dynamic = 'force-dynamic'

const BUILD = process.env.APP_BUILD || 'dev'
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const fail = (status: number, message: string) => json({ error: message }, status)

async function route(req: NextRequest, path: string[]) {
  const disabled = disabledApiResponse(new URL(req.url).pathname)
  if (disabled) return disabled
  const name = path.join('/')
  if (req.method === 'POST' && req.headers.get('x-site-movil') !== '1') return fail(403, 'Pedido no permitido.')

  if (name === 'version' && req.method === 'GET') return json({ build: BUILD, apiVersion: MOVIL_API_VERSION })

  if (name === 'ingresar' && req.method === 'POST') {
    const body = await req.json().catch(() => ({}))
    const response = await keystoneClient<{ auth: { sessionToken?: string; message?: string } }>(`
      mutation($email: String!, $password: String!) {
        auth: authenticateUserWithPassword(email: $email, password: $password) {
          ... on UserAuthenticationWithPasswordSuccess { sessionToken }
          ... on UserAuthenticationWithPasswordFailure { message }
        }
      }
    `, { email: String(body.email || '').slice(0, 200), password: String(body.password || '').slice(0, 200) })
    const token = response.success ? response.data.auth?.sessionToken : null
    if (!token) return fail(401, 'El usuario o la contraseña no son correctos.')
    const store = await cookies()
    store.set('keystonejs-session', token, { secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', httpOnly: true, maxAge: 60 * 60 * 24 * 30 })
    const viewer = await movilViewer()
    if (!viewer) return fail(403, 'Tu usuario no tiene acceso a clientes.')
    return json({ viewer })
  }

  if (name === 'salir' && req.method === 'POST') {
    await keystoneClient('mutation { endSession }').catch(() => null)
    const store = await cookies()
    store.set('keystonejs-session', '', { maxAge: -1, path: '/' })
    return json({ ok: true })
  }

  if (name === 'sync' && req.method === 'GET') {
    const since = req.nextUrl.searchParams.get('since')
    const withRef = req.nextUrl.searchParams.get('ref') === '1' || !since
    const viewer = await movilViewer()
    if (!viewer) return fail(401, 'Iniciá sesión de nuevo.')
    const result = await movilSync(since, withRef)
    if (!result.ok) return fail(502, 'El sistema no respondió. Se reintenta solo.')
    return json(result.data)
  }

  if (name === 'cambios' && req.method === 'POST') {
    const viewer = await movilViewer()
    if (!viewer) return fail(401, 'Iniciá sesión de nuevo.')
    const body = await req.json().catch(() => null)
    const changes = Array.isArray(body?.changes) ? (body.changes as MChange[]) : null
    if (!changes) return fail(400, 'Faltan los cambios.')
    return json({ results: await movilApplyChanges(changes, viewer.id) })
  }

  return fail(404, 'No existe.')
}

type Ctx = { params: Promise<{ path?: string[] }> }
export async function GET(req: NextRequest, ctx: Ctx) { return route(req, (await ctx.params).path || []) }
export async function POST(req: NextRequest, ctx: Ctx) { return route(req, (await ctx.params).path || []) }
