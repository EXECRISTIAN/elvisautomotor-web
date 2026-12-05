import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Crown } from '@/features/rey/Crown'
import { CLUB } from '@/features/rey/club'
import { activateTrialMembership, getClubStatus } from '@/features/rey/membership'

export const dynamic = 'force-dynamic'

// Etapa 2: hacerse miembro. En producción el alta la confirma el webhook de Mercado Pago.
export default async function ReyUnirme() {
  const status = await getClubStatus()
  if (!status.signedIn) redirect('/account?next=/rey/club/entrar')
  if (status.member) redirect('/rey/club')
  return (
    <section className="rey-page rey-club">
      <Crown className="rey-crown" />
      <p className="rey-kicker">Paso 2 de 2</p>
      <h1>Un paso<br /><em>y estás adentro.</em></h1>
      <p className="rey-lead">Sorteos, rifas, subastas, preventa, eventos y {CLUB.questionsPerMonth} preguntas directas por mes que Elvis responde sí o sí.</p>
      <div className="rey-join">
        <p className="rey-price"><span>{CLUB.priceLabel}</span> / mes</p>
        <p className="rey-small">Se paga con Mercado Pago y se renueva solo cada mes. Lo cancelas cuando quieras.</p>
        <form action={activateTrialMembership} style={{ width: '100%' }}>
          <button type="submit" className="rey-btn rey-btn-gold">Activar membresía de prueba</button>
        </form>
        <p className="rey-small rey-test">Versión de muestra: se activa sin cobro por 30 días.</p>
        <Link href="/rey/club" className="rey-small">Volver</Link>
      </div>
    </section>
  )
}
