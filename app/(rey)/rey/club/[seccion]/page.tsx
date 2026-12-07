import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { Crown } from '@/features/rey/Crown'
import { MEMBER_CONTENT } from '@/features/rey/club'
import { getClubStatus } from '@/features/rey/membership'
import { MemberSection } from '@/features/rey/MemberSections'
import { MemberGuard, PointsBadge } from '@/features/rey/LocalClub'

export const dynamic = 'force-dynamic'

// Páginas internas del Club: solo miembros. Quien no lo es vuelve al Club (versión borrosa).
export default async function ClubSeccion({ params }: { params: Promise<{ seccion: string }> }) {
  const { seccion } = await params
  const item = MEMBER_CONTENT.find((c) => c.slug === seccion)
  if (!item) notFound()
  const status = await getClubStatus()
  if (!status.member) redirect('/rey/club')

  return (
    <section className="rey-page rey-club rey-sec">
      <Link href="/rey/club" className="rey-back">← Volver al Club</Link>
      <MemberGuard />
      <Crown className="rey-crown" />
      <PointsBadge />
      <p className="rey-kicker">{item.kind} · Solo miembros</p>
      <h1>{item.title}</h1>
      <p className="rey-lead">{item.text}</p>
      <p className="rey-small rey-test">Contenido de ejemplo para la demo.</p>
      <MemberSection slug={item.slug} />
    </section>
  )
}
