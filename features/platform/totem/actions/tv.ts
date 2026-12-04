'use server'

import { keystoneClient } from '@/features/dashboard/lib/keystoneClient'
import { cleanTvSettings, type TvSettings } from '@/features/tv/options'
import { approvePairCode, fetchManifest, settingsToRow } from '@/features/tv/server'

export type TvScreenRow = {
  id: string
  name: string
  status: string
  view: string
  orientation: string
  theme: string
  colorBg: string
  colorPanel: string
  colorText: string
  colorAccent: string
  backgroundMode: string
  backgroundUrl: string
  backgroundMime: string
  backgroundDim: number
  overscan: number
  followAuto: boolean
  updAuto: boolean
  updEveryHours: number
  updWhen: string
  updFrom: string
  updTo: string
  configVersion: number
  autoConfigVersion: string
  lastSeenAt: string | null
  lastIp: string
  platform: string
  model: string
  appVersion: string
  pairCode: string
  pairExpiresAt: string | null
  createdAt: string
}

export type TvSystemSettings = { tvAutoApprove: boolean; tvAppUpdates: boolean; tvManifestUrl: string }

const FIELDS = 'id name status view orientation theme colorBg colorPanel colorText colorAccent backgroundMode backgroundUrl backgroundMime backgroundDim overscan followAuto updAuto updEveryHours updWhen updFrom updTo configVersion autoConfigVersion lastSeenAt lastIp platform model appVersion pairCode pairExpiresAt createdAt'

async function canManage() {
  const me = await keystoneClient<{ authenticatedItem: { role: { canManageSettings: boolean | null } | null } | null }>(
    `query { authenticatedItem { ... on User { role { canManageSettings } } } }`, {}, { cache: 'no-store' })
  return me.success && me.data.authenticatedItem?.role?.canManageSettings === true
}

export async function getTvScreens() {
  const response = await keystoneClient<{ tvScreens: TvScreenRow[]; totemConfig: TvSystemSettings | null }>(`
    query { tvScreens(orderBy: [{ createdAt: asc }]) { ${FIELDS} } totemConfig { tvAutoApprove tvAppUpdates tvManifestUrl } }
  `, {}, { cache: 'no-store' })
  if (!response.success) return { success: false as const, error: response.error }
  const system = response.data.totemConfig ?? { tvAutoApprove: false, tvAppUpdates: true, tvManifestUrl: '' }
  return { success: true as const, data: { screens: response.data.tvScreens ?? [], system } }
}

/** Vincular: el código de 6 números que muestra el TV. */
export async function approveTvCode(code: string) {
  if (!(await canManage())) return { success: false as const, error: 'Solo un administrador puede vincular pantallas.' }
  const screen = await approvePairCode(code)
  if (!screen) return { success: false as const, error: 'No hay ningún TV esperando con ese código (o venció). Revisá el número en el TV.' }
  return { success: true as const, data: screen }
}

export type TvBackgroundUpload = { data: string; mime: string } | null

export async function saveTvScreen(id: string, input: Partial<TvSettings>, upload?: TvBackgroundUpload) {
  const settings = cleanTvSettings(input)
  const data: Record<string, unknown> = settingsToRow(settings)
  if (upload) {
    if (!/^image\/(jpeg|png|webp)$/.test(upload.mime)) return { success: false as const, error: 'La imagen tiene que ser JPG, PNG o WebP.' }
    if (upload.data.length > 6_000_000) return { success: false as const, error: 'La imagen es muy pesada (máximo 4 MB).' }
    data.backgroundData = upload.data
    data.backgroundMime = upload.mime
    data.backgroundMode = 'upload'
  }
  if (upload === null) { data.backgroundData = ''; data.backgroundMime = ''; if (data.backgroundMode === 'upload') data.backgroundMode = 'none' }
  if (data.backgroundMode === 'url' && !settings.backgroundUrl) return { success: false as const, error: 'Escribí la dirección https:// de la imagen.' }
  const response = await keystoneClient<{ updateTvScreen: TvScreenRow | null }>(`
    mutation ($id: ID!, $data: TvScreenUpdateInput!) { updateTvScreen(where: { id: $id }, data: $data) { ${FIELDS} } }
  `, { id, data })
  if (!response.success || !response.data.updateTvScreen) return { success: false as const, error: response.success ? 'No se encontró la pantalla.' : response.error }
  return { success: true as const, data: response.data.updateTvScreen }
}

export async function setTvScreenStatus(id: string, status: 'active' | 'disabled') {
  const response = await keystoneClient<{ updateTvScreen: TvScreenRow | null }>(`
    mutation ($id: ID!, $status: String!) { updateTvScreen(where: { id: $id }, data: { status: $status }) { ${FIELDS} } }
  `, { id, status })
  if (!response.success || !response.data.updateTvScreen) return { success: false as const, error: response.success ? 'No se encontró la pantalla.' : response.error }
  return { success: true as const, data: response.data.updateTvScreen }
}

export async function deleteTvScreen(id: string) {
  const response = await keystoneClient(`mutation ($id: ID!) { deleteTvScreen(where: { id: $id }) { id } }`, { id })
  if (!response.success) return { success: false as const, error: response.error }
  return { success: true as const }
}

export async function saveTvSystem(input: TvSystemSettings) {
  const url = String(input.tvManifestUrl || '').trim().slice(0, 500)
  const data = { tvAutoApprove: Boolean(input.tvAutoApprove), tvAppUpdates: Boolean(input.tvAppUpdates), tvManifestUrl: url }
  const current = await keystoneClient<{ totemConfig: { id: string } | null }>(`query { totemConfig { id } }`, {}, { cache: 'no-store' })
  if (!current.success) return { success: false as const, error: current.error }
  const response = current.data.totemConfig
    ? await keystoneClient(`mutation ($data: TotemConfigUpdateInput!) { updateTotemConfig(data: $data) { id } }`, { data })
    : await keystoneClient(`mutation ($data: TotemConfigCreateInput!) { createTotemConfig(data: $data) { id } }`, { data })
  if (!response.success) return { success: false as const, error: response.error }
  return { success: true as const, data }
}

/** "Probar" el punto de configuración automática. */
export async function checkTvManifest(url: string) {
  if (!(await canManage())) return { success: false as const, error: 'Solo un administrador puede hacerlo.' }
  const clean = String(url || '').trim()
  if (!clean) return { success: false as const, error: 'Escribí la dirección del punto de configuración.' }
  const { manifest, error } = await fetchManifest(clean)
  if (!manifest) return { success: false as const, error }
  return { success: true as const, data: manifest }
}
