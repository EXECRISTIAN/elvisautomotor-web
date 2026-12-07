import { redirect } from 'next/navigation'

import { getClubStatus } from '@/features/rey/membership'

export const dynamic = 'force-dynamic'

// "Quiero entrar": cada persona va a su etapa.
//  1) Sin sesión -> crear cuenta / iniciar sesión (y vuelve acá).
//  2) Con cuenta, sin membresía -> hacerse miembro.
//  3) Miembro -> el contenido del Club.
export default async function ClubEntrar() {
  const status = await getClubStatus()
  if (!status.signedIn) redirect('/account?next=/rey/club/entrar')
  if (!status.member) redirect('/rey/club/unirme')
  redirect('/rey/club')
}
