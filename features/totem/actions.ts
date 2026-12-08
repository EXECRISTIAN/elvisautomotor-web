'use server'

import { apiClient } from '@/features/storefront/lib/config'
import { DEMO_SUBMISSION_MESSAGE, isDemoMode } from '@/features/lib/demoMode'
import { toPublicTotemConfig, type PublicTotemConfig, type TotemBoard } from './options'

const CONFIG_QUERY = `query PublicTotemConfig {
  publicTotemConfig { active welcomeTitle welcomeSubtitle thankYouMessage askName askVehicle showTurnNumber idleSeconds ticketType idOptions reasons fullRegistration askSurname }
}`

/** Configuración vigente del tótem. Si el servidor no responde, usa la configuración por defecto. */
export async function getTotemConfig(): Promise<PublicTotemConfig> {
  try {
    const data = await apiClient.request<{ publicTotemConfig: PublicTotemConfig }>(CONFIG_QUERY)
    return data.publicTotemConfig
  } catch {
    return toPublicTotemConfig(null)
  }
}

const BOARD_QUERY = `query PublicTotemBoard {
  publicTotemBoard {
    active title sound callSound callSoundUrl callVolume callRepeat voiceMode now waitingCount
    called { id code label reasonLabel advisor location directions screenText announcement audioUrl callSound calledAt status }
    waiting { id code label reasonLabel advisor location directions screenText announcement audioUrl callSound calledAt status }
  }
}`

/** Estado de la pantalla de turnos (TV). null si el servidor no respondió: la pantalla conserva lo último. */
export async function getTotemBoard(): Promise<TotemBoard | null> {
  try {
    const data = await apiClient.request<{ publicTotemBoard: TotemBoard }>(BOARD_QUERY)
    return data.publicTotemBoard
  } catch {
    return null
  }
}

export type TotemVisitInput = {
  identification: string
  dni?: string
  phone?: string
  name?: string
  /** Apellido solo (ya va incluido en name). */
  lastName?: string
  reason: string
  vehicleDetail?: string
  rooftopSlug?: string
  idempotencyKey: string
}

export type TotemVisitResult =
  | { success: true; ticketCode: string; greetingName: string }
  | { success: false; error: string }

const FAILED = 'No pudimos registrar tu llegada. Probá de nuevo o acercate a recepción.'

export async function submitTotemVisitAction(input: TotemVisitInput): Promise<TotemVisitResult> {
  if (isDemoMode()) return { success: false, error: DEMO_SUBMISSION_MESSAGE }
  try {
    const data = await apiClient.request<{ submitTotemVisit: { ok: boolean; errorMessage?: string | null; ticketCode?: string | null; greetingName?: string | null } }>(
      `mutation SubmitTotemVisit($data: SubmitTotemVisitInput!) {
        submitTotemVisit(data: $data) { ok errorCode errorMessage visitId ticketCode greetingName reused }
      }`,
      { data: (({ lastName: _lastName, ...rest }) => rest)(input) }
    )
    const payload = data.submitTotemVisit
    if (!payload?.ok) return { success: false, error: payload?.errorMessage || FAILED }
    return { success: true, ticketCode: payload.ticketCode || '', greetingName: payload.greetingName || '' }
  } catch {
    return { success: false, error: FAILED }
  }
}
