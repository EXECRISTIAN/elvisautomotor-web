import Link from 'next/link'
import Image from 'next/image'
import { Handshake, MapPin, ShieldCheck, Store } from 'lucide-react'
import { Container } from '../components/Container'
import { HomeReviews } from '../components/HomeReviewsFaq'
import { site, mapsHref } from '@/features/site'

// Nosotros: textos de site.config.ts (content.about*).
const ICONS = [ShieldCheck, Handshake, Store]
const VALORES = site.content.aboutHighlights.map((item, i) => ({ ...item, icon: ICONS[i % ICONS.length] }))

export function NosotrosPage() {
  const years = site.content.aboutSince ? new Date().getFullYear() - site.content.aboutSince : 0
  return (
    <div className="sb-nos">
      <section className="sb-nos-hero" aria-labelledby="nos-title">
        <Image src={site.images.about} alt="" fill unoptimized priority sizes="100vw" className="object-cover object-[50%_70%]" />
        <span className="sb-hero-shade" aria-hidden="true" />
        <Container className="relative py-20 md:py-28">
          <p className="sb-eyebrow">Nosotros</p>
          <h1 id="nos-title" className="sf-display mt-3 max-w-3xl text-[clamp(2rem,4.5vw,3.4rem)]">
            {years > 0 ? <>{years} años de </> : <>Conoce </>}<span className="sf-gold-text">{years > 0 ? 'trayectoria' : 'quiénes somos'}</span>
          </h1>
          <p className="mt-5 max-w-2xl text-[1.05rem] leading-relaxed" style={{ color: 'var(--sf-ink-2)' }} data-edit="nosotrosIntro">
            Somos {site.brand.name}{site.content.aboutSince ? `, desde ${site.content.aboutSince}` : ''}. {site.content.aboutIntro}
          </p>
        </Container>
      </section>

      <section className="sb-band sb-section" aria-labelledby="nos-valores">
        <Container>
          <h2 id="nos-valores" className="sr-only">Cómo trabajamos</h2>
          <ul className="grid gap-8 md:grid-cols-3">
            {VALORES.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon className="size-9" strokeWidth={1.3} style={{ color: 'var(--sf-accent)' }} aria-hidden="true" />
                <h3 className="mt-4 text-[0.95rem] font-bold uppercase tracking-[0.06em]">{title}</h3>
                <p className="mt-2 text-[0.92rem] leading-relaxed" style={{ color: 'var(--sf-ink-2)' }}>{text}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="sb-band sb-section" aria-labelledby="nos-visita">
        <Container>
          <h2 id="nos-visita" className="sf-display text-[clamp(1.5rem,3vw,2.1rem)]">Visítanos</h2>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {mapsHref('') && <a href={mapsHref('')} target="_blank" rel="noreferrer" className="sf-btn sf-btn-primary rounded-[8px]"><MapPin className="size-4" aria-hidden="true" />Cómo llegar</a>}
            <Link href="/contact" className="sf-btn sf-btn-outline rounded-[8px]">Horarios y contacto</Link>
          </div>
        </Container>
      </section>

      <HomeReviews />
    </div>
  )
}
