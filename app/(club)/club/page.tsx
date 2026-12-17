/* eslint-disable @next/next/no-html-link-for-pages -- la muestra estática navega con recarga completa */
import Link from 'next/link'
import { Crown } from '@/features/club/Crown'
import { CLUB, CLUB_GROUPS, MEMBER_CONTENT } from '@/features/club/club'
import { getClubStatus } from '@/features/club/membership'
import { ClubGuestGate, MemberGuard, MemberName, PointsBadge } from '@/features/club/LocalClub'
import { site } from '@/features/site'

export const dynamic = 'force-dynamic'

export default async function ReyClub() {
  const status = await getClubStatus()
  if (status.member) return <MemberClub name={status.name} until={status.memberUntil} />
  return (
    <section className="club-page club-club">
      <ClubGuestGate />
      <Crown className="club-crown" />
      <p className="club-kicker">Solo miembros</p>
      <h1><em>{site.apps.clubName}</em></h1>
      <p className="club-lead">{CLUB.lead}</p>

      <ul className="club-locked">
        {CLUB.teasers.map((t) => (
          <li key={t.title}>
            <span className="club-lock" aria-hidden="true">✦</span>
            <h3 aria-hidden="true">
              {t.title.split(t.hide)[0]}<span className="club-blur-word">{t.hide}</span>{t.title.split(t.hide)[1]}
            </h3>
            <p className="club-blur" aria-hidden="true">{t.hidden}</p>
            <span className="sr-only">Contenido solo para miembros</span>
          </li>
        ))}
      </ul>

      <div className="club-join">
        <p className="club-price"><span>{CLUB.priceLabel}</span> / mes</p>
        <p className="club-small">Se renueva solo cada mes. Lo cancelas cuando quieras desde Mercado Pago.</p>
        <a href="/club/entrar" className="club-btn club-btn-gold">Quiero entrar</a>
        <p className="club-small club-test">Versión de muestra: el pago funciona en modo prueba, sin cobros reales.</p>
      </div>
    </section>
  )
}

function MemberClub({ name, until }: { name?: string | null; until?: string | null }) {
  const hasta = until ? new Date(until).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' }) : null
  return (
    <section className="club-page club-club">
      <MemberGuard />
      <Crown className="club-crown" />
      <PointsBadge />
      <p className="club-kicker">Miembro del Club{hasta ? ` · activo hasta el ${hasta}` : ''}</p>
      <h1>Bienvenido{name ? <>, <MemberName fallback={name.split(' ')[0]} /></> : ''}<br /><em>a la primera fila.</em></h1>
      <p className="club-lead">Esto es lo que hay adentro este mes.</p>
      <p className="club-small club-test">Contenido de ejemplo para la demo: fechas, premios y unidades se cargan desde el panel.</p>
      {CLUB_GROUPS.map((g) => (
        <div key={g.title} className="club-group">
          <h2 className="club-group-title">{g.title}</h2>
          <ul className="club-locked club-member">
            {g.slugs.map((slug) => MEMBER_CONTENT.find((c) => c.slug === slug)!).map((c) => (
              <li key={c.slug}>
                <span className="club-kind">{c.kind}</span>
                <h3>{c.title}</h3>
                <p>{c.text}</p>
                <p className="club-meta">{c.meta}</p>
                <Link href={`/club/${c.slug}`} className="club-card-cta">{c.cta} →</Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
