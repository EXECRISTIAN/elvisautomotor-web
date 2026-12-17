import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Crown } from '@/features/club/Crown'
import { CLUB } from '@/features/club/club'
import { activateTrialMembership, getClubStatus } from '@/features/club/membership'

export const dynamic = 'force-dynamic'

// Etapa 2: hacerse miembro. En producción el alta la confirma el webhook de Mercado Pago.
export default async function ReyUnirme() {
  const status = await getClubStatus()
  if (!status.signedIn) redirect('/account?next=/club/entrar')
  if (status.member) redirect('/club')
  return (
    <section className="club-page club-club">
      <Crown className="club-crown" />
      <p className="club-kicker">Paso 2 de 2</p>
      <h1>Un paso<br /><em>y estás adentro.</em></h1>
      <p className="club-lead">Sorteos, rifas, subastas, preventa, eventos y {CLUB.questionsPerMonth} preguntas directas por mes al equipo.</p>
      <div className="club-join">
        <p className="club-price"><span>{CLUB.priceLabel}</span> / mes</p>
        <p className="club-small">Se paga con Mercado Pago y se renueva solo cada mes. Lo cancelas cuando quieras.</p>
        <form action={activateTrialMembership} style={{ width: '100%' }}>
          <button type="submit" className="club-btn club-btn-gold">Activar membresía de prueba</button>
        </form>
        <p className="club-small club-test">Versión de muestra: se activa sin cobro por 30 días.</p>
        <Link href="/club" className="club-small">Volver</Link>
      </div>
    </section>
  )
}
