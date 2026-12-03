import { keystoneClient } from '@/features/dashboard/lib/keystoneClient'
import {
  completeLeadTask, createLead, createLeadTask, getCrmRooftops, getCrmViewer, getLeadVehicleOptions,
  recordLeadInteraction, transitionLead, updateLeadDetails,
} from '@/features/platform/crm/actions'
import { updateCustomerContact } from '@/features/platform/customers/actions'

import {
  MOVIL_API_VERSION,
  type ChangeResult, type MChange, type MCustomer, type MLead, type MReference, type SyncResponse,
} from './types'

const TAKE = 5000

/* ------------------------------------------------------------------ lectura */

type RawCustomer = {
  id: string; firstName: string | null; lastName: string | null; primaryEmail: string | null; primaryPhone: string | null
  status: string | null; preferredChannel: string | null; createdAt: string; updatedAt: string
  rooftop: { id: string } | null; household: { displayName: string | null } | null
}

type RawLead = {
  id: string; firstName: string | null; lastName: string | null; email: string | null; phone: string | null
  source: string | null; status: string | null; budgetRange: string | null; timeframe: string | null; tradeInVehicle: string | null
  notes: string | null; lostReasonCode: string | null; lastContact: string | null; createdAt: string; updatedAt: string
  customer: { id: string } | null; rooftop: { id: string } | null
  assignedSalesperson: { id: string; name: string | null } | null
  interestedVehicle: { id: string; year: number | null; make: string | null; model: string | null; stockNumber: string | null } | null
  interactions: Array<{ id: string; interactionType: string | null; outcome: string | null; notes: string | null; date: string | null; followUpDate: string | null; performedBy: { name: string | null } | null }>
  tasks: Array<{ id: string; title: string | null; description: string | null; priority: string | null; dueDate: string | null; completed: boolean | null; completedDate: string | null; assignedTo: { id: string; name: string | null } | null }>
}

const CUSTOMER_FIELDS = 'id firstName lastName primaryEmail primaryPhone status preferredChannel createdAt updatedAt rooftop { id } household { displayName }'
const LEAD_FIELDS = `
  id firstName lastName email phone source status budgetRange timeframe tradeInVehicle notes lostReasonCode lastContact createdAt updatedAt
  customer { id } rooftop { id }
  assignedSalesperson { id name }
  interestedVehicle { id year make model stockNumber }
  interactions(orderBy: { date: desc }, take: 30) { id interactionType outcome notes date followUpDate performedBy { name } }
  tasks(orderBy: { dueDate: asc }, take: 30) { id title description priority dueDate completed completedDate assignedTo { id name } }
`

function vehicleLabel(v: { year: number | null; make: string | null; model: string | null; stockNumber: string | null }) {
  return [v.year, v.make, v.model].filter(Boolean).join(' ') + (v.stockNumber ? ` · ${v.stockNumber}` : '')
}

function toCustomer(c: RawCustomer): MCustomer {
  return {
    id: c.id, firstName: c.firstName || '', lastName: c.lastName || '', primaryEmail: c.primaryEmail, primaryPhone: c.primaryPhone,
    status: c.status, preferredChannel: c.preferredChannel, household: c.household?.displayName || null, rooftopId: c.rooftop?.id || null,
    createdAt: c.createdAt, updatedAt: c.updatedAt,
  }
}

function toLead(l: RawLead): MLead {
  return {
    id: l.id, customerId: l.customer?.id || null, rooftopId: l.rooftop?.id || null,
    firstName: l.firstName || '', lastName: l.lastName || '', email: l.email, phone: l.phone, source: l.source,
    status: l.status || 'new', budgetRange: l.budgetRange, timeframe: l.timeframe, tradeInVehicle: l.tradeInVehicle,
    notes: l.notes, lostReasonCode: l.lostReasonCode, lastContact: l.lastContact, createdAt: l.createdAt, updatedAt: l.updatedAt,
    interestedVehicle: l.interestedVehicle ? { id: l.interestedVehicle.id, label: vehicleLabel(l.interestedVehicle) } : null,
    assignedTo: l.assignedSalesperson,
    interactions: (l.interactions || []).map((i) => ({ ...i, performedBy: i.performedBy?.name || null })),
    tasks: (l.tasks || []).map((t) => ({ ...t, completed: Boolean(t.completed) })),
  }
}

export async function movilViewer() {
  const viewer = await getCrmViewer()
  if (!viewer) return null
  const me = await keystoneClient<{ authenticatedItem: { email: string | null } | null }>(
    'query { authenticatedItem { ... on User { email } } }', {}, { cache: 'no-store' })
  return {
    id: viewer.id, name: viewer.name, email: me.success ? me.data.authenticatedItem?.email || null : null,
    canManageLeads: viewer.canManageLeads, canViewAllLeads: viewer.canViewAllLeads,
  }
}

async function reference(): Promise<MReference | null> {
  const viewer = await movilViewer()
  if (!viewer) return null
  const [rooftops, vehicles] = await Promise.all([getCrmRooftops(), getLeadVehicleOptions()])
  return {
    viewer,
    rooftops,
    vehicles: (Array.isArray(vehicles) ? vehicles : []).map((v) => ({ id: v.id, label: vehicleLabel(v), rooftopId: v.rooftop?.id || null })),
  }
}

/** Datos para el teléfono: todo (primera vez) o solo lo que cambió desde `since`. */
export async function movilSync(since: string | null, withReference: boolean) {
  const sinceDate = since && !Number.isNaN(Date.parse(since)) ? new Date(since).toISOString() : null
  const customerWhere = sinceDate
    ? { AND: [{ status: { equals: 'active' } }, { updatedAt: { gt: sinceDate } }] }
    : { status: { equals: 'active' } }
  const leadWhere = sinceDate
    ? { OR: [{ updatedAt: { gt: sinceDate } }, { interactions: { some: { updatedAt: { gt: sinceDate } } } }, { tasks: { some: { updatedAt: { gt: sinceDate } } } }] }
    : {}
  const serverTime = new Date().toISOString()
  const response = await keystoneClient<{
    customers: RawCustomer[]; leads: RawLead[]; customerIds: Array<{ id: string }>; leadIds: Array<{ id: string }>
  }>(`
    query MovilSync($cw: CustomerWhereInput!, $lw: LeadWhereInput!, $take: Int!) {
      customers(where: $cw, orderBy: [{ updatedAt: asc }], take: $take) { ${CUSTOMER_FIELDS} }
      leads(where: $lw, orderBy: [{ updatedAt: asc }], take: $take) { ${LEAD_FIELDS} }
      customerIds: customers(where: { status: { equals: "active" } }, take: 50000) { id }
      leadIds: leads(take: 50000) { id }
    }
  `, { cw: customerWhere, lw: leadWhere, take: TAKE }, { cache: 'no-store' })
  if (!response.success) return { ok: false as const, error: response.error }
  const data: SyncResponse = {
    apiVersion: MOVIL_API_VERSION,
    serverTime,
    since: sinceDate,
    customers: response.data.customers.map(toCustomer),
    leads: response.data.leads.map(toLead),
    customerIds: response.data.customerIds.map((c) => c.id),
    leadIds: response.data.leadIds.map((l) => l.id),
    reference: withReference ? await reference() : null,
    more: response.data.customers.length >= TAKE || response.data.leads.length >= TAKE,
  }
  return { ok: true as const, data }
}

/* ------------------------------------------------------------------ cambios */

/** Los motivos del sistema vienen en inglés: se traducen los habituales. */
export function friendlyReason(message: string) {
  const text = String(message || '')
  if (/concurrent|expected ?updated|stale|has changed|was (modified|updated)/i.test(text)) return 'Alguien lo cambió en el sistema mientras tanto. Se trajo la versión actual: revisala y volvé a guardar.'
  if (/permission is required|not allowed|access denied/i.test(text)) return 'Tu usuario no tiene permiso para hacer esto.'
  if (/Invalid lead transition/i.test(text)) return 'Ese cambio de estado no se puede hacer desde el estado actual de la consulta.'
  if (/lost-sale reason is required/i.test(text)) return 'Para marcarla como perdida hay que elegir el motivo.'
  if (/not found|not accessible/i.test(text)) return 'Ya no existe en el sistema o no tenés acceso.'
  return text || 'El sistema no aceptó el cambio.'
}

type CommandResult = { success: true; data?: unknown } | { success: false; error: string; rejected?: boolean }

function resultOf(id: string, response: CommandResult): ChangeResult {
  if (response.success) return { id, status: 'ok' }
  return response.rejected
    ? { id, status: 'rejected', message: friendlyReason(response.error) }
    : { id, status: 'error', message: 'No se pudo enviar. Se reintenta solo.' }
}

const S = (value: unknown, max = 2000) => String(value ?? '').trim().slice(0, max)
const optionalDate = (value: unknown) => (typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : undefined)

function leadForm(p: Record<string, unknown>) {
  return {
    firstName: S(p.firstName, 100), lastName: S(p.lastName, 100), email: S(p.email, 200), phone: S(p.phone, 60),
    source: S(p.source, 40) || 'walk-in', budgetRange: S(p.budgetRange, 40), timeframe: S(p.timeframe, 40),
    tradeInVehicle: S(p.tradeInVehicle, 200), notes: S(p.notes, 5000), interestedVehicleId: S(p.interestedVehicleId, 60),
  }
}

/**
 * Aplica en orden los cambios hechos en el teléfono. Cada uno lleva su clave de idempotencia: si el
 * teléfono reenvía (se cortó la conexión antes de recibir la respuesta) el sistema no lo duplica.
 * Si uno falla por la red se corta ahí, para no aplicar los siguientes fuera de orden.
 */
async function currentUpdatedAt(list: 'lead' | 'customer', id: string) {
  const response = await keystoneClient<{ item: { updatedAt: string } | null }>(
    `query ($id: ID!) { item: ${list}(where: { id: $id }) { updatedAt } }`, { id }, { cache: 'no-store' })
  return response.success ? response.data.item?.updatedAt || '' : ''
}

export async function movilApplyChanges(changes: MChange[], viewerId: string) {
  const results: ChangeResult[] = []
  const tmp = new Map<string, string>()
  const real = (id: string) => tmp.get(id) || id
  // Registros que este mismo envío ya modificó (o que el teléfono marca con base "refresh" porque los
  // modificó un envío anterior): su versión cambió por un cambio propio, no de otra persona.
  const touched = new Set<string>()
  const base = async (list: 'lead' | 'customer', id: string, sent: string) =>
    sent === 'refresh' || touched.has(id) ? await currentUpdatedAt(list, id) : sent
  for (const change of changes.slice(0, 200)) {
    const key = `movil:${S(change.id, 80)}`
    const p = (change.payload || {}) as Record<string, unknown>
    let result: ChangeResult
    try {
      switch (change.kind) {
        case 'customer.contact':
          result = resultOf(change.id, await updateCustomerContact({
            customerId: S(p.customerId, 60), expectedUpdatedAt: await base('customer', S(p.customerId, 60), S(change.base, 40)),
            firstName: S(p.firstName, 100), lastName: S(p.lastName, 100), primaryEmail: S(p.primaryEmail, 200), primaryPhone: S(p.primaryPhone, 60),
            idempotencyKey: key,
          }))
          break
        case 'lead.create': {
          const response = await createLead({ ...leadForm(p), rooftopId: S(p.rooftopId, 60), assignedToId: viewerId, idempotencyKey: key })
          result = resultOf(change.id, response)
          if (response.success) {
            const lead = response.data.openLead
            tmp.set(S(p.tmpId, 80), lead.id)
            result.created = { tmpId: S(p.tmpId, 80), leadId: lead.id, customerId: lead.customerId || null }
          }
          break
        }
        case 'lead.details':
          result = resultOf(change.id, await updateLeadDetails({ ...leadForm(p), leadId: real(S(p.leadId, 80)), expectedUpdatedAt: await base('lead', real(S(p.leadId, 80)), S(change.base, 40)), idempotencyKey: key }))
          break
        case 'lead.status':
          result = resultOf(change.id, await transitionLead({
            id: real(S(p.leadId, 80)), toStatus: S(p.toStatus, 40),
            lostReasonCode: S(p.lostReasonCode, 40) || undefined, lostReasonDetails: S(p.lostReasonDetails, 500) || undefined, idempotencyKey: key,
          }))
          break
        case 'lead.interaction':
          result = resultOf(change.id, await recordLeadInteraction({
            leadId: real(S(p.leadId, 80)), interactionType: S(p.interactionType, 30) || 'phone', outcome: S(p.outcome, 30) || undefined,
            notes: S(p.notes, 5000) || '-', date: optionalDate(p.date), followUpDate: optionalDate(p.followUpDate), idempotencyKey: key,
          }))
          break
        case 'task.create':
          result = resultOf(change.id, await createLeadTask({
            leadId: real(S(p.leadId, 80)), title: S(p.title, 200), dueDate: optionalDate(p.dueDate), priority: S(p.priority, 20) || 'medium',
            assignedToId: viewerId, idempotencyKey: key,
          }))
          break
        case 'task.complete':
          result = resultOf(change.id, await completeLeadTask(real(S(p.leadId, 80)) || null, S(p.taskId, 60)))
          break
        default:
          result = { id: (change as { id: string }).id, status: 'rejected', message: 'Esta versión del sistema no reconoce el cambio. Actualizá la app.' }
      }
    } catch {
      result = { id: change.id, status: 'error', message: 'No se pudo enviar. Se reintenta solo.' }
    }
    results.push(result)
    if (result.status === 'ok') {
      if (typeof p.leadId === 'string') touched.add(real(p.leadId))
      if (typeof p.customerId === 'string') touched.add(p.customerId)
      if (result.created) { touched.add(result.created.leadId); if (result.created.customerId) touched.add(result.created.customerId) }
    }
    if (result.status === 'error') break
  }
  return results
}
