import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { Crown } from '@/features/club/Crown'
import { MEMBER_CONTENT } from '@/features/club/club'
import { getClubStatus } from '@/features/club/membership'
import { MemberSection } from '@/features/club/MemberSections'
import { MemberGuard, PointsBadge } from '@/features/club/LocalClub'

export const dynamic = 'force-dynamic'

// Páginas internas del Club: solo miembros. Quien no lo es vuelve al Club (versión borrosa).
export default async function ClubSeccion({ params }: { params: Promise<{ seccion: string }> }) {
  const { seccion } = await params
  const item = MEMBER_CONTENT.find((c) => c.slug === seccion)
  if (!item) notFound()
  const status = await getClubStatus()
  if (!status.member) redirect('/club')

  return (
    <section className="club-page club-club club-sec">
      <Link href="/club" className="club-back">← Volver al Club</Link>
      <MemberGuard />
      <Crown className="club-crown" />
      <PointsBadge />
      <p className="club-kicker">{item.kind} · Para miembros</p>
      <h1>{item.title}</h1>
      <p className="club-lead">{item.text}</p>
      <p className="club-small club-test">Contenido de ejemplo para la demo.</p>
      <MemberSection slug={item.slug} />
    </section>
  )
}
