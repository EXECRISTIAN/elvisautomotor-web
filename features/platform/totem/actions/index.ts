'use server'

import { revalidatePath } from 'next/cache'

import { keystoneClient } from '@/features/dashboard/lib/keystoneClient'
import { CALL_SOUNDS } from '@/features/totem/sounds'
import { TTS_PRESETS } from '@/features/ai/ttsPresets'
import type { RouteInsights } from '@/features/totem/routes'
import { cleanTicketDigits, cleanTicketFormat, cleanTicketSeparator, cleanTicketType, TOTEM_DEFAULTS, TOTEM_ID_OPTIONS, TOTEM_REASONS, TOTEM_VOICE_MODES, TOTEM_VOICE_TEXT_MODES, ticketLetters, ticketPrefixes } from '@/features/totem/options'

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
  location: { id: string; name: string } | null
}

export type TotemLocationRow = {
  id: string
  name: string
  directions: string
  showDirections: boolean
  callSound: string
  active: boolean
  sortOrder: number | null
  staff: { id: string; name: string }[]
}

const BOOL_FIELDS = [
  'active', 'askName', 'askVehicle', 'showTurnNumber', 'createLead', 'askSurname', 'boardActive', 'boardShowNames', 'boardShowAdvisor', 'boardSound',
  'locationsEnabled', 'learnRoutes', 'showDirections',
  ...TOTEM_ID_OPTIONS.map((o) => o.field),
  ...TOTEM_REASONS.map((r) => r.field),
]
const TEXT_FIELDS: Record<string, number> = {
  welcomeTitle: 120, welcomeSubtitle: 160, thankYouMessage: 200, boardTitle: 60,
  screenTemplate: 240, voiceTemplate: 400, voiceAiInstructions: 600, callSoundUrl: 500,
  ttsBaseURL: 300, ttsModel: 80, ttsVoice: 80, ttsRegion: 40,
}
const SELECT_FIELDS: Record<string, readonly string[]> = {
  callSound: CALL_SOUNDS.map((s) => s.value),
  registration: ['quick', 'full'],
  boardSurname: ['hide', 'initial', 'full'],
  voiceMode: TOTEM_VOICE_MODES.map((m) => m.value),
  voiceTextMode: TOTEM_VOICE_TEXT_MODES.map((m) => m.value),
  ttsProvider: TTS_PRESETS.map((p) => p.value),
}
const SETTINGS_QUERY = `${BOOL_FIELDS.join(' ')} ${Object.keys(TEXT_FIELDS).join(' ')} ${Object.keys(SELECT_FIELDS).join(' ')} idleSeconds boardRecentMinutes callVolume callRepeat ttsKeyPreview ticketType ticketFormat ticketDigits ticketSeparator ticketLetters ticketPrefixes`
const VISIT_FIELDS = 'id createdAt ticketCode turnNumber identification dni phone name reason vehicleDetail previousVisits status calledAt attendedAt attendedBy { id name } customer { id firstName lastName } lead { id status } location { id name }'
const LOCATION_FIELDS = 'id name directions showDirections callSound active sortOrder staff(orderBy: [{ name: asc }]) { id name }'

function defaultTotemSettings(): TotemSettings {
  return {
    ...Object.fromEntries(BOOL_FIELDS.map((f) => [f, (TOTEM_DEFAULTS as any)[f] ?? TOTEM_REASONS.find((r) => r.field === f)?.defaultOn ?? true])),
    welcomeTitle: TOTEM_DEFAULTS.welcomeTitle,
    welcomeSubtitle: TOTEM_DEFAULTS.welcomeSubtitle,
    thankYouMessage: TOTEM_DEFAULTS.thankYouMessage,
    idleSeconds: TOTEM_DEFAULTS.idleSeconds,
    boardTitle: TOTEM_DEFAULTS.boardTitle,
    boardRecentMinutes: TOTEM_DEFAULTS.boardRecentMinutes,
    ...Object.fromEntries(Object.keys(TEXT_FIELDS).filter((f) => f in TOTEM_DEFAULTS).map((f) => [f, (TOTEM_DEFAULTS as any)[f]])),
    callSound: TOTEM_DEFAULTS.callSound,
    registration: 'quick',
    askSurname: false,
    boardSurname: 'initial',
    voiceMode: TOTEM_DEFAULTS.voiceMode,
    voiceTextMode: TOTEM_DEFAULTS.voiceTextMode,
    ttsProvider: TOTEM_DEFAULTS.ttsProvider,
    callVolume: TOTEM_DEFAULTS.callVolume,
    callRepeat: TOTEM_DEFAULTS.callRepeat,
    ttsKeyPreview: '',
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
    totemLocations: TotemLocationRow[]
    authenticatedItem: { id: string; name: string; role: { canManageSettings: boolean | null } | null } | null
  }>(`
    query TotemDesk($since: DateTime!) {
      totemConfig { ${SETTINGS_QUERY} }
      totemVisits(where: { createdAt: { gte: $since } }, orderBy: [{ createdAt: desc }], take: 300) { ${VISIT_FIELDS} }
      totemLocations(orderBy: [{ sortOrder: asc }, { name: asc }]) { ${LOCATION_FIELDS} }
      authenticatedItem { ... on User { id name role { canManageSettings } } }
    }
  `, { since: since.toISOString() }, { cache: 'no-store' })
  if (!response.success) return { success: false as const, error: response.error }
  // Recorridos aprendidos (si está activado) y, para el administrador, la lista de usuarios.
  const extra = await keystoneClient<{ totemRouteInsights: RouteInsights | null }>(`query { totemRouteInsights }`, {}, { cache: 'no-store' })
  const canEdit = response.data.authenticatedItem?.role?.canManageSettings === true
  const users = canEdit
    ? await keystoneClient<{ users: { id: string; name: string }[] }>(`query { users(orderBy: [{ name: asc }], take: 200) { id name } }`, {}, { cache: 'no-store' })
    : null
  const me = response.data.authenticatedItem
  const locations = response.data.totemLocations ?? []
  return {
    success: true as const,
    data: {
      settings: withDefaults(response.data.totemConfig),
      visits: response.data.totemVisits ?? [],
      locations,
      insights: extra.success ? extra.data.totemRouteInsights : null,
      users: users?.success ? users.data.users : [],
      me: me ? { id: me.id, name: me.name, locationId: locations.find((l) => l.active && l.staff.some((u) => u.id === me.id))?.id ?? null } : null,
      canEdit,
    },
  }
}

export async function saveTotemSettings(input: TotemSettings) {
  const data: Record<string, unknown> = {}
  for (const field of BOOL_FIELDS) data[field] = Boolean(input[field])
  for (const [field, max] of Object.entries(TEXT_FIELDS)) data[field] = String(input[field] ?? '').trim().slice(0, max)
  for (const [field, options] of Object.entries(SELECT_FIELDS)) data[field] = options.includes(String(input[field])) ? String(input[field]) : (TOTEM_DEFAULTS as any)[field]
  const volume = Math.round(Number(input.callVolume))
  data.callVolume = Number.isFinite(volume) ? Math.min(100, Math.max(5, volume)) : TOTEM_DEFAULTS.callVolume
  const repeat = Math.round(Number(input.callRepeat))
  data.callRepeat = Number.isFinite(repeat) ? Math.min(3, Math.max(1, repeat)) : TOTEM_DEFAULTS.callRepeat
  if (data.callSoundUrl && !/^https:\/\/\S+$/i.test(String(data.callSoundUrl))) return { success: false as const, error: 'El sonido propio tiene que ser una dirección https://' }
  // La clave del servicio de voz solo se cambia si se escribe una nueva (o se pide borrarla).
  if (typeof input.ttsKey === 'string' && input.ttsKey.trim()) data.ttsKeySealed = input.ttsKey.trim()
  if (input.ttsKeyClear === true) data.ttsKeySealed = ''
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

export type TotemAction = 'call' | 'recall' | 'transfer' | 'done' | 'left' | 'requeue'

/**
 * Llamar (a un lugar), volver a llamar, pasar al siguiente lugar, terminar.
 * Cada llamado queda en el recorrido de la visita para aprender el paso siguiente.
 */
export async function totemAction(visitId: string, action: TotemAction, locationId?: string | null) {
  const response = await keystoneClient<{ totemCall: TotemVisitRow | null }>(`
    mutation TotemCall($data: TotemCallInput!) {
      totemCall(data: $data) { ${VISIT_FIELDS} }
    }
  `, { data: { visitId, action, locationId: locationId || null } })
  if (!response.success || !response.data.totemCall) return { success: false as const, error: response.success ? 'No se encontró la visita.' : response.error }
  revalidatePath('/totem/pantalla')
  return { success: true as const, data: response.data.totemCall }
}

/** "Mi lugar": dónde atiende el usuario que tiene la sesión abierta. */
export async function setMyTotemLocation(locationId: string | null) {
  const response = await keystoneClient<{ setMyTotemLocation: string | null }>(`mutation ($id: ID) { setMyTotemLocation(locationId: $id) }`, { id: locationId })
  if (!response.success) return { success: false as const, error: response.error }
  return { success: true as const, data: response.data.setMyTotemLocation }
}

export type TotemLocationInput = { id?: string; name: string; directions: string; showDirections: boolean; callSound: string; active: boolean; sortOrder: number; staffIds: string[] }

export async function saveTotemLocation(input: TotemLocationInput, previousStaffIds: string[] = []) {
  const name = String(input.name || '').trim().slice(0, 60)
  if (!name) return { success: false as const, error: 'Escribí el nombre o número del lugar.' }
  const data: Record<string, unknown> = {
    name,
    directions: String(input.directions || '').trim().slice(0, 240),
    showDirections: Boolean(input.showDirections),
    callSound: input.callSound && CALL_SOUNDS.some((s) => s.value === input.callSound) ? input.callSound : 'default',
    active: Boolean(input.active),
    sortOrder: Number.isFinite(Number(input.sortOrder)) ? Math.round(Number(input.sortOrder)) : 0,
  }
  const add = input.staffIds.filter((id) => !previousStaffIds.includes(id)).map((id) => ({ id }))
  const remove = previousStaffIds.filter((id) => !input.staffIds.includes(id)).map((id) => ({ id }))
  data.staff = input.id ? { connect: add, disconnect: remove } : { connect: input.staffIds.map((id) => ({ id })) }
  const response = input.id
    ? await keystoneClient<{ result: TotemLocationRow | null }>(`mutation ($id: ID!, $data: TotemLocationUpdateInput!) { result: updateTotemLocation(where: { id: $id }, data: $data) { ${LOCATION_FIELDS} } }`, { id: input.id, data })
    : await keystoneClient<{ result: TotemLocationRow | null }>(`mutation ($data: TotemLocationCreateInput!) { result: createTotemLocation(data: $data) { ${LOCATION_FIELDS} } }`, { data })
  if (!response.success || !response.data.result) return { success: false as const, error: response.success ? 'No se pudo guardar.' : response.error }
  return { success: true as const, data: response.data.result }
}

export async function deleteTotemLocation(id: string) {
  const response = await keystoneClient<{ deleteTotemLocation: { id: string } | null }>(`mutation ($id: ID!) { deleteTotemLocation(where: { id: $id }) { id } }`, { id })
  if (!response.success) return { success: false as const, error: response.error }
  return { success: true as const }
}

export type AnnouncementPreview = { screenText: string; voiceText: string; audioUrl: string | null; warnings: string[] }

/** "Probar anuncio": arma la frase (y el audio, si la voz es con IA) con lo que está en el formulario. */
export async function previewTotemAnnouncement(settings: TotemSettings, ttsKey?: string) {
  const pick = (field: string) => (settings[field] === undefined ? undefined : settings[field])
  const data: Record<string, unknown> = {}
  for (const field of ['screenTemplate', 'voiceTemplate', 'voiceMode', 'voiceTextMode', 'voiceAiInstructions', 'ttsProvider', 'ttsBaseURL', 'ttsModel', 'ttsVoice', 'ttsRegion']) {
    const value = pick(field)
    if (value !== undefined) data[field] = String(value)
  }
  for (const field of ['showDirections', 'boardShowNames', 'boardShowAdvisor']) data[field] = Boolean(pick(field))
  if (pick('boardSurname') !== undefined) data.boardSurname = String(pick('boardSurname'))
  if (ttsKey?.trim()) data.ttsKey = ttsKey.trim()
  const response = await keystoneClient<{ previewTotemAnnouncement: AnnouncementPreview }>(`
    mutation ($data: TotemAnnouncementPreviewInput!) { previewTotemAnnouncement(data: $data) { screenText voiceText audioUrl warnings } }
  `, { data })
  if (!response.success) return { success: false as const, error: response.error }
  return { success: true as const, data: response.data.previewTotemAnnouncement }
}
