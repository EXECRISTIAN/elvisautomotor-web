'use server'

import { revalidatePath } from 'next/cache'

import { keystoneClient } from '@/features/dashboard/lib/keystoneClient'
import { cleanTicketDigits, cleanTicketFormat, cleanTicketSeparator, cleanTicketType, TOTEM_DEFAULTS, TOTEM_ID_OPTIONS, TOTEM_REASONS, ticketLetters, ticketPrefixes } from '@/features/totem/options'

export type TotemSettings = Record<string, boolean | string | number | Record<string, string>>

export type TotemVisitRow = {
  id: string
  createdAt: string
  ticketCode: string
  turnNumber: number | null
  identification: string
  dni: string
  phone: string
  name: string
  reason: string
  vehicleDetail: string
  previousVisits: number | null
  status: string
  attendedAt: string | null
  calledAt: string | null
  attendedBy: { id: string; name: string } | null
  customer: { id: string; firstName: string; lastName: string } | null
  lead: { id: string; status: string } | null
}

const BOOL_FIELDS = [
  'active', 'askName', 'askVehicle', 'showTurnNumber', 'createLead', 'boardActive', 'boardShowNames', 'boardShowAdvisor', 'boardSound',
  ...TOTEM_ID_OPTIONS.map((o) => o.field),
  ...TOTEM_REASONS.map((r) => r.field),
]
const TEXT_FIELDS: Record<string, number> = { welcomeTitle: 120, welcomeSubtitle: 160, thankYouMessage: 200, boardTitle: 60 }
const SETTINGS_QUERY = `${BOOL_FIELDS.join(' ')} ${Object.keys(TEXT_FIELDS).join(' ')} idleSeconds boardRecentMinutes ticketType ticketFormat ticketDigits ticketSeparator ticketLetters ticketPrefixes`
const VISIT_FIELDS = 'id createdAt ticketCode turnNumber identification dni phone name reason vehicleDetail previousVisits status calledAt attendedAt attendedBy { id name } customer { id firstName lastName } lead { id status }'

function defaultTotemSettings(): TotemSettings {
  return {
    ...Object.fromEntries(BOOL_FIELDS.map((f) => [f, (TOTEM_DEFAULTS as any)[f] ?? TOTEM_REASONS.find((r) => r.field === f)?.defaultOn ?? true])),
    welcomeTitle: TOTEM_DEFAULTS.welcomeTitle,
    welcomeSubtitle: TOTEM_DEFAULTS.welcomeSubtitle,
    thankYouMessage: TOTEM_DEFAULTS.thankYouMessage,
    idleSeconds: TOTEM_DEFAULTS.idleSeconds,
    boardTitle: TOTEM_DEFAULTS.boardTitle,
    boardRecentMinutes: TOTEM_DEFAULTS.boardRecentMinutes,
    ticketType: TOTEM_DEFAULTS.ticketType,
    ticketFormat: TOTEM_DEFAULTS.ticketFormat,
    ticketDigits: TOTEM_DEFAULTS.ticketDigits,
    ticketSeparator: TOTEM_DEFAULTS.ticketSeparator,
    ticketLetters: ticketLetters(null),
    ticketPrefixes: ticketPrefixes(null),
  }
}

/** Completa lo guardado con los valores por defecto (las letras vacías toman la de fábrica). */
function withDefaults(row: Record<string, any> | null | undefined): TotemSettings {
  const merged: Record<string, any> = { ...defaultTotemSettings() }
  for (const [key, value] of Object.entries(row ?? {})) if (value !== null && value !== undefined) merged[key] = value
  merged.ticketLetters = ticketLetters(row?.ticketLetters)
  merged.ticketPrefixes = ticketPrefixes(row?.ticketPrefixes)
  merged.ticketType = cleanTicketType(merged.ticketType)
  merged.ticketFormat = cleanTicketFormat(merged.ticketType, merged.ticketFormat)
  return merged as TotemSettings
}

export async function getTotemDesk(days = 1) {
  const since = new Date(Date.now() - Math.max(1, Math.min(31, days)) * 24 * 60 * 60 * 1000)
  if (days === 1) {
    // "Hoy" en Buenos Aires (UTC-3).
    const local = new Date(Date.now() - 3 * 60 * 60 * 1000)
    since.setTime(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 3))
  }
  const response = await keystoneClient<{
    totemConfig: TotemSettings | null
    totemVisits: TotemVisitRow[]
    authenticatedItem: { id: string; role: { canManageSettings: boolean | null } | null } | null
  }>(`
    query TotemDesk($since: DateTime!) {
      totemConfig { ${SETTINGS_QUERY} }
      totemVisits(where: { createdAt: { gte: $since } }, orderBy: [{ createdAt: desc }], take: 300) { ${VISIT_FIELDS} }
      authenticatedItem { ... on User { id role { canManageSettings } } }
    }
  `, { since: since.toISOString() }, { cache: 'no-store' })
  if (!response.success) return { success: false as const, error: response.error }
  return {
    success: true as const,
    data: {
      settings: withDefaults(response.data.totemConfig),
      visits: response.data.totemVisits ?? [],
      canEdit: response.data.authenticatedItem?.role?.canManageSettings === true,
    },
  }
}

export async function saveTotemSettings(input: TotemSettings) {
  const data: Record<string, unknown> = {}
  for (const field of BOOL_FIELDS) data[field] = Boolean(input[field])
  for (const [field, max] of Object.entries(TEXT_FIELDS)) data[field] = String(input[field] ?? '').trim().slice(0, max)
  const idle = Math.round(Number(input.idleSeconds))
  data.idleSeconds = Number.isFinite(idle) ? Math.min(300, Math.max(15, idle)) : TOTEM_DEFAULTS.idleSeconds
  const recent = Math.round(Number(input.boardRecentMinutes))
  data.boardRecentMinutes = Number.isFinite(recent) ? Math.min(120, Math.max(5, recent)) : TOTEM_DEFAULTS.boardRecentMinutes
  if (!data.boardTitle) data.boardTitle = TOTEM_DEFAULTS.boardTitle
  const ticketType = cleanTicketType(input.ticketType)
  data.ticketType = ticketType
  data.ticketFormat = cleanTicketFormat(ticketType, input.ticketFormat)
  data.ticketDigits = cleanTicketDigits(input.ticketDigits)
  data.ticketSeparator = cleanTicketSeparator(input.ticketSeparator)
  data.ticketLetters = ticketLetters(input.ticketLetters)
  data.ticketPrefixes = ticketPrefixes(input.ticketPrefixes)
  // Registro único: la primera vez se crea; después se actualiza.
  const current = await keystoneClient<{ totemConfig: { id: string } | null }>(`query { totemConfig { id } }`, {}, { cache: 'no-store' })
  if (!current.success) return { success: false as const, error: current.error }
  const response = current.data.totemConfig
    ? await keystoneClient<{ result: TotemSettings | null }>(`
        mutation SaveTotemConfig($data: TotemConfigUpdateInput!) {
          result: updateTotemConfig(data: $data) { ${SETTINGS_QUERY} }
        }
      `, { data })
    : await keystoneClient<{ result: TotemSettings | null }>(`
        mutation CreateTotemConfig($data: TotemConfigCreateInput!) {
          result: createTotemConfig(data: $data) { ${SETTINGS_QUERY} }
        }
      `, { data })
  if (!response.success) return { success: false as const, error: response.error }
  revalidatePath('/totem')
  revalidatePath('/totem/pantalla')
  return { success: true as const, data: withDefaults(response.data.result) }
}

const STATUSES = new Set(['waiting', 'attending', 'done', 'left'])

/** Cambia el estado. 'recall' vuelve a mostrar el código en la pantalla de turnos (TV). */
export async function setTotemVisitStatus(id: string, status: string, current?: { calledAt?: string | null }) {
  const recall = status === 'recall'
  if (recall) status = 'attending'
  if (!STATUSES.has(status)) return { success: false as const, error: 'Estado no válido.' }
  const me = await keystoneClient<{ authenticatedItem: { id: string } | null }>(`query { authenticatedItem { ... on User { id } } }`, {}, { cache: 'no-store' })
  const userId = me.success ? me.data.authenticatedItem?.id : null
  const now = new Date().toISOString()
  const data: Record<string, unknown> = { status }
  if (status === 'attending' || status === 'done') {
    data.attendedAt = now
    if (userId) data.attendedBy = { connect: { id: userId } }
  }
  // Llamar o volver a llamar marca la hora del llamado; "Atendido" sin llamado previo también cuenta.
  if (status === 'attending' || (status === 'done' && !current?.calledAt)) data.calledAt = now
  if (status === 'waiting') {
    data.attendedAt = null
    data.calledAt = null
    data.attendedBy = { disconnect: true }
  }
  const response = await keystoneClient<{ updateTotemVisit: TotemVisitRow | null }>(`
    mutation SetTotemVisitStatus($id: ID!, $data: TotemVisitUpdateInput!) {
      updateTotemVisit(where: { id: $id }, data: $data) { ${VISIT_FIELDS} }
    }
  `, { id, data })
  if (!response.success || !response.data.updateTotemVisit) return { success: false as const, error: response.success ? 'No se encontró la visita.' : response.error }
  return { success: true as const, data: response.data.updateTotemVisit }
}
