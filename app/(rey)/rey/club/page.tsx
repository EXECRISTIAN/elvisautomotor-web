/* eslint-disable @next/next/no-html-link-for-pages -- la muestra estática navega con recarga completa */
import Link from 'next/link'
import { Crown } from '@/features/rey/Crown'
import { CLUB, CLUB_GROUPS, MEMBER_CONTENT } from '@/features/rey/club'
import { getClubStatus } from '@/features/rey/membership'
import { ClubGuestGate, MemberGuard, MemberName, PointsBadge } from '@/features/rey/LocalClub'

export const dynamic = 'force-dynamic'

export default async function ReyClub() {
  const status = await getClubStatus()
  if (status.member) return <MemberClub name={status.name} until={status.memberUntil} />
  return (
    <section className="rey-page rey-club">
      <ClubGuestGate />
      <Crown className="rey-crown" />
      <p className="rey-kicker">Solo miembros</p>
      <h1>El Club<br /><em>de la Corona</em></h1>
      <p className="rey-lead">{CLUB.lead}</p>

      <ul className="rey-locked">
        {CLUB.teasers.map((t) => (
          <li key={t.title}>
            <span className="rey-lock" aria-hidden="true">✦</span>
            <h3 aria-hidden="true">
              {t.title.split(t.hide)[0]}<span className="rey-blur-word">{t.hide}</span>{t.title.split(t.hide)[1]}
            </h3>
            <p className="rey-blur" aria-hidden="true">{t.hidden}</p>
            <span className="sr-only">Contenido solo para miembros</span>
          </li>
        ))}
      </ul>

      <div className="rey-join">
        <p className="rey-price"><span>{CLUB.priceLabel}</span> / mes</p>
        <p className="rey-small">Se renueva solo cada mes. Lo cancelas cuando quieras desde Mercado Pago.</p>
        <a href="/rey/club/entrar" className="rey-btn rey-btn-gold">Quiero entrar</a>
        <p className="rey-small rey-test">Versión de muestra: el pago funciona en modo prueba, sin cobros reales.</p>
      </div>
    </section>
  )
}

function MemberClub({ name, until }: { name?: string | null; until?: string | null }) {
  const hasta = until ? new Date(until).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' }) : null
  return (
    <section className="rey-page rey-club">
      <MemberGuard />
      <Crown className="rey-crown" />
      <PointsBadge />
      <p className="rey-kicker">Miembro del Club{hasta ? ` · activo hasta el ${hasta}` : ''}</p>
      <h1>Bienvenido{name ? <>, <MemberName fallback={name.split(' ')[0]} /></> : ''}<br /><em>a la primera fila.</em></h1>
      <p className="rey-lead">Esto es lo que hay adentro este mes.</p>
      <p className="rey-small rey-test">Contenido de ejemplo para la demo: fechas, premios y unidades se cargan con Elvis.</p>
      {CLUB_GROUPS.map((g) => (
        <div key={g.title} className="rey-group">
          <h2 className="rey-group-title">{g.title}</h2>
          <ul className="rey-locked rey-member">
            {g.slugs.map((slug) => MEMBER_CONTENT.find((c) => c.slug === slug)!).map((c) => (
              <li key={c.slug}>
                <span className="rey-kind">{c.kind}</span>
                <h3>{c.title}</h3>
                <p>{c.text}</p>
                <p className="rey-meta">{c.meta}</p>
                <Link href={`/rey/club/${c.slug}`} className="rey-card-cta">{c.cta} →</Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
