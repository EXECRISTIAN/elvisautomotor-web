'use server'

import { apiClient } from '@/features/storefront/lib/config'
import { DEMO_SUBMISSION_MESSAGE, isDemoMode } from '@/features/lib/demoMode'
import { toPublicTotemConfig, type PublicTotemConfig } from './options'

const CONFIG_QUERY = `query PublicTotemConfig {
  publicTotemConfig { active welcomeTitle welcomeSubtitle thankYouMessage askName askVehicle showTurnNumber idleSeconds ticketType idOptions reasons }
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

export type TotemVisitInput = {
  identification: string
  dni?: string
  phone?: string
  name?: string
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
      { data: input }
    )
    const payload = data.submitTotemVisit
    if (!payload?.ok) return { success: false, error: payload?.errorMessage || FAILED }
    return { success: true, ticketCode: payload.ticketCode || '', greetingName: payload.greetingName || '' }
  } catch {
    return { success: false, error: FAILED }
  }
}
