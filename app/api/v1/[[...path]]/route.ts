import type { IncomingMessage } from 'node:http'
import { randomUUID } from 'node:crypto'

import { openApiSpec } from '@/features/api-v1/openapi'
import { keystoneContext } from '@/features/keystone/context'
import { TOTEM_STATUS_LABELS } from '@/features/totem/options'
import { emitWebhookEvent } from '@/features/webhooks/deliver'
import { leadWebhookData } from '@/features/webhooks/events'
import { site } from '@/features/site'
import { disabledApiResponse } from '@/features/site'

// API REST para servicios propios (/api/v1). Autenticación con las claves "of_" de
// Panel → Integraciones → API; cada clave solo puede lo que permiten sus permisos, porque las
// consultas corren por GraphQL con el control de acceso normal. Descripción: /api/v1/openapi.json

export const dynamic = 'force-dynamic'

const VEHICLE_FIELDS = 'id stockNumber vin year make model trim condition status mileage priceCents exteriorColor fuelType transmission createdAt updatedAt'
const LEAD_FIELDS = 'id createdAt firstName lastName email phone source status timeframe notes interestedVehicle { id year make model } assignedSalesperson { id name }'
const VISIT_FIELDS = 'id createdAt ticketCode identification phone name reason vehicleDetail status calledAt attendedAt notes lead { id } location { id name }'
const STATUS_ACTIONS: Record<string, string> = { attending: 'call', done: 'done', left: 'left', waiting: 'requeue' }
const TOTEM_ACTIONS = new Set(['call', 'recall', 'transfer', 'done', 'left', 'requeue'])

// Límite simple por clave dentro del proceso (sin tareas en segundo plano).
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 120
const hits = new Map<string, { start: number; count: number }>()
function rateLimited(key: string) {
  const now = Date.now()
  const entry = hits.get(key)
  if (!entry || now - entry.start > WINDOW_MS) {
    if (hits.size > 5000) hits.clear()
    hits.set(key, { start: now, count: 1 })
    return false
  }
  entry.count += 1
  return entry.count > MAX_PER_WINDOW
}

function fail(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status, headers: { 'Cache-Control': 'no-store' } })
}

function ok(data: unknown, status = 200) {
  return Response.json({ data }, { status, headers: { 'Cache-Control': 'no-store' } })
}

function limitParam(url: URL, max = 200) {
  const value = Number(url.searchParams.get('limit') || 50)
  return Number.isFinite(value) ? Math.min(max, Math.max(1, Math.round(value))) : 50
}

function offsetParam(url: URL) {
  const value = Number(url.searchParams.get('offset') || 0)
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0
}

function sinceParam(url: URL) {
  const raw = url.searchParams.get('since')
  if (!raw) return null
  const date = new Date(raw)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

async function apiContext(req: Request) {
  const authorization = req.headers.get('authorization') || ''
  if (!authorization.startsWith('Bearer of_')) return null
  const headers: Record<string, string> = { authorization }
  for (const name of ['x-real-ip', 'x-forwarded-for']) {
    const value = req.headers.get(name)
    if (value) headers[name] = value
  }
  const context = await keystoneContext.withRequest({ headers, method: req.method, url: new URL(req.url).pathname } as IncomingMessage)
  return context.session?.apiKeyId ? context : null
}

async function run(context: any, query: string, variables: Record<string, unknown> = {}) {
  const result = await context.graphql.raw({ query, variables })
  if (result.errors?.length) {
    const message = String(result.errors[0]?.message || 'Error')
    const denied = /access denied|not allowed|permission|KS_ACCESS_DENIED/i.test(message)
    const error = new Error(denied ? 'La clave no tiene permiso para esta operación.' : message)
    ;(error as any).status = denied ? 403 : 400
    throw error
  }
  return result.data as any
}

async function handle(req: Request, segments: string[]) {
  const url = new URL(req.url)
  const path = segments.join('/')
  const method = req.method.toUpperCase()

  if (method === 'GET' && (path === 'openapi.json' || path === '')) {
    if (path === 'openapi.json') return Response.json(openApiSpec(url.origin), { headers: { 'Access-Control-Allow-Origin': '*' } })
    return Response.json({ name: `${site.brand.name} API`, version: 1, docs: `${url.origin}/api/v1/openapi.json` })
  }

  const context = await apiContext(req)
  if (!context) return fail(401, 'UNAUTHORIZED', 'Falta una clave válida: Authorization: Bearer of_...')
  if (rateLimited(String(context.session.apiKeyId))) return fail(429, 'RATE_LIMITED', 'Demasiadas solicitudes. Probá de nuevo en un minuto.')

  // GET /vehicles, /vehicles/:id
  if (segments[0] === 'vehicles' && method === 'GET') {
    if (segments[1]) {
      const data = await run(context, `query ($id: ID!) { vehicle(where: { id: $id }) { ${VEHICLE_FIELDS} } }`, { id: segments[1] })
      return data.vehicle ? ok(data.vehicle) : fail(404, 'NOT_FOUND', 'No existe ese auto.')
    }
    const status = url.searchParams.get('status') || 'available'
    const q = (url.searchParams.get('q') || '').trim().slice(0, 80)
    const where: Record<string, unknown> = {}
    if (status !== 'all') where.status = { equals: status }
    if (q) where.OR = ['make', 'model', 'trim', 'vin', 'stockNumber'].map((f) => ({ [f]: { contains: q, mode: 'insensitive' } }))
    const data = await run(context, `query ($where: VehicleWhereInput!, $take: Int, $skip: Int!) { vehicles(where: $where, take: $take, skip: $skip, orderBy: [{ createdAt: desc }]) { ${VEHICLE_FIELDS} } }`, { where, take: limitParam(url), skip: offsetParam(url) })
    return ok(data.vehicles)
  }

  // GET /leads, POST /leads
  if (path === 'leads' && method === 'GET') {
    const since = sinceParam(url)
    if (since === undefined) return fail(400, 'INVALID_SINCE', 'La fecha "since" no es válida.')
    const where: Record<string, unknown> = {}
    const status = url.searchParams.get('status')
    if (status) where.status = { equals: status }
    if (since) where.createdAt = { gte: since }
    const data = await run(context, `query ($where: LeadWhereInput!, $take: Int, $skip: Int!) { leads(where: $where, take: $take, skip: $skip, orderBy: [{ createdAt: desc }]) { ${LEAD_FIELDS} } }`, { where, take: limitParam(url), skip: offsetParam(url) })
    return ok(data.leads)
  }
  if (path === 'leads' && method === 'POST') {
    let body: any
    try { body = await req.json() } catch { return fail(400, 'INVALID_JSON', 'El cuerpo tiene que ser JSON.') }
    if (!body || typeof body !== 'object') return fail(400, 'INVALID_JSON', 'El cuerpo tiene que ser un objeto JSON.')
    // Sin rooftopId va a la sucursal principal; openLead igual comprueba que la clave tenga permiso ahí.
    const main = body.rooftopId ? null : await keystoneContext.sudo().prisma.rooftop.findFirst({ where: { status: 'active' }, orderBy: { createdAt: 'asc' }, select: { id: true } })
    const rooftopId = String(body.rooftopId || main?.id || '')
    if (!rooftopId) return fail(400, 'NO_ROOFTOP', 'No hay ninguna sucursal activa.')
    const idempotencyKey = (req.headers.get('idempotency-key') || '').trim().slice(0, 120) || randomUUID()
    const startedAt = new Date(Date.now() - 1000)
    const data = await run(context, `mutation ($data: OpenLeadInput!) { openLead(data: $data) { id customerId assignedToId reused } }`, {
      data: {
        rooftopId,
        firstName: String(body.firstName ?? ''),
        lastName: String(body.lastName ?? ''),
        email: body.email ? String(body.email) : null,
        phone: body.phone ? String(body.phone) : null,
        source: String(body.source || 'third-party'),
        timeframe: body.timeframe ? String(body.timeframe) : null,
        tradeInVehicle: body.tradeInVehicle ? String(body.tradeInVehicle) : null,
        notes: body.notes ? String(body.notes) : null,
        interestedVehicleId: body.interestedVehicleId ? String(body.interestedVehicleId) : null,
        idempotencyKey,
      },
    })
    const result = data.openLead
    if (!result.reused) {
      const lead = await leadWebhookData(keystoneContext, String(result.id)).catch(() => null)
      if (lead && new Date(lead.createdAt) >= startedAt) emitWebhookEvent(keystoneContext, 'lead.created', { ...lead, workflow: 'api' })
    }
    return ok(result, result.reused ? 200 : 201)
  }

  // GET /totem/visits, PATCH /totem/visits/:id
  if (segments[0] === 'totem' && segments[1] === 'visits') {
    if (method === 'GET' && !segments[2]) {
      const since = sinceParam(url)
      if (since === undefined) return fail(400, 'INVALID_SINCE', 'La fecha "since" no es válida.')
      const where: Record<string, unknown> = {}
      const status = url.searchParams.get('status')
      if (status) where.status = { equals: status }
      if (since) where.createdAt = { gte: since }
      const data = await run(context, `query ($where: TotemVisitWhereInput!, $take: Int) { totemVisits(where: $where, take: $take, orderBy: [{ createdAt: desc }]) { ${VISIT_FIELDS} } }`, { where, take: limitParam(url) })
      return ok(data.totemVisits)
    }
    if (method === 'PATCH' && segments[2]) {
      let body: any
      try { body = await req.json() } catch { return fail(400, 'INVALID_JSON', 'El cuerpo tiene que ser JSON.') }
      // "action" (call, recall, transfer, done, left, requeue) o, como antes, "status".
      const status = String(body?.status || '')
      const action = body?.action ? String(body.action) : STATUS_ACTIONS[status]
      if (body?.action && !TOTEM_ACTIONS.has(action)) return fail(400, 'INVALID_ACTION', `Acción inválida. Opciones: ${[...TOTEM_ACTIONS].join(', ')}.`)
      if (!body?.action && status && !(status in TOTEM_STATUS_LABELS)) return fail(400, 'INVALID_STATUS', `Estado inválido. Opciones: ${Object.keys(TOTEM_STATUS_LABELS).join(', ')}.`)
      if (!action && typeof body?.notes !== 'string') return fail(400, 'INVALID_BODY', 'Mandá "action", "status" o "notes".')
      let visit: any = null
      if (action) {
        const data = await run(context, `mutation ($data: TotemCallInput!) { totemCall(data: $data) { ${VISIT_FIELDS} } }`, { data: { visitId: segments[2], action, locationId: body.locationId ? String(body.locationId) : null } })
        visit = data.totemCall
      }
      if (typeof body.notes === 'string') {
        const data = await run(context, `mutation ($id: ID!, $data: TotemVisitUpdateInput!) { updateTotemVisit(where: { id: $id }, data: $data) { ${VISIT_FIELDS} } }`, { id: segments[2], data: { notes: body.notes.slice(0, 2000) } })
        visit = data.updateTotemVisit
      }
      return visit ? ok(visit) : fail(404, 'NOT_FOUND', 'No existe esa visita.')
    }
  }

  return fail(404, 'NOT_FOUND', 'Esa ruta no existe. Ver /api/v1/openapi.json')
}

async function entry(req: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const disabled = disabledApiResponse(new URL(req.url).pathname)
  if (disabled) return disabled
  const { path = [] } = await params
  try {
    return await handle(req, path)
  } catch (error) {
    const status = (error as any)?.status
    if (status) return fail(status, status === 403 ? 'FORBIDDEN' : 'BAD_REQUEST', (error as Error).message)
    console.error('API v1 error:', error instanceof Error ? error.message : 'Unknown error')
    return fail(500, 'INTERNAL', 'Error interno.')
  }
}

export { entry as GET, entry as POST, entry as PATCH }
