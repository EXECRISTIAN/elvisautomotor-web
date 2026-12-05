'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { apiClient } from '@/features/storefront/lib/config'
import { getAuthHeaders } from '@/features/storefront/lib/data/cookies'

export type ClubStatus = { signedIn: boolean; member: boolean; memberUntil: string | null; name: string | null }
const GUEST: ClubStatus = { signedIn: false, member: false, memberUntil: null, name: null }

// En qué etapa está la persona: 1) sin cuenta / sin sesión, 2) con cuenta pero no es miembro, 3) miembro.
export async function getClubStatus(): Promise<ClubStatus> {
  try {
    const { clubMembershipStatus } = await apiClient.request<{ clubMembershipStatus: ClubStatus }>(
      `query ClubStatus { clubMembershipStatus { signedIn member memberUntil name } }`,
      {},
      await getAuthHeaders()
    )
    return clubMembershipStatus ?? GUEST
  } catch {
    return GUEST
  }
}

// Alta de PRUEBA (sin cobro). Con Mercado Pago, la membresía la activa el webhook del pago.
export async function activateTrialMembership() {
  await apiClient.request(`mutation { activateClubTrialMembership { member } }`, {}, await getAuthHeaders())
  revalidatePath('/rey/club')
  redirect('/rey/club')
}
