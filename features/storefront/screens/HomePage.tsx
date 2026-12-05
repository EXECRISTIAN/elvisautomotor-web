import Link from 'next/link'
import { CarFront, Handshake, Headset, ShieldCheck, Zap } from 'lucide-react'
import { Container } from '../components/Container'
import { HomeReviews } from '../components/HomeReviewsFaq'
import { WhatsAppButton } from '../components/WhatsAppButton'
import { loadStorefrontBusiness } from '../lib/data/storefront-business'
import { createStorefrontBusiness } from '../lib/business'
import { clubFont } from '../lib/clubFont'
import { ELVIS_ABOUT, ELVIS_ZERO_KM_BRANDS } from '../lib/elvisContent'

// Fotos reales de Elvis: frente del salón (Google Maps, subida por la agencia, sep. 2026) e interior (Instagram).
const HERO_PHOTO = '/images/elvis/salon-frente.jpg'

const HIGHLIGHTS = [
  { icon: ShieldCheck, title: `Desde ${ELVIS_ABOUT.since}`, text: 'Compra segura, con transparencia en cada operación.', href: '/inventory' },
  { icon: Handshake, title: 'Hasta 100% financiado', text: 'Banco Nación y Provincia. Sujeto a aprobación.', href: '/financing' },
  { icon: CarFront, title: 'Compramos tu usado', text: 'O lo tomamos en Plan Canje.', href: '/trade-in' },
  { icon: Headset, title: 'Consulta gratuita', text: 'Te asesoramos en todo el proceso.', href: '/contact' },
]

function SectionTitle({ eyebrow, title, id }: { eyebrow: string; title: string; id?: string }) {
  return (
    <div>
      <p className="elv-eyebrow">{eyebrow}</p>
      <h2 id={id} className="sf-display mt-2 text-[clamp(1.5rem,3vw,2.1rem)]">{title}</h2>
    </div>
  )
}

export async function HomePage() {
  const settings = await loadStorefrontBusiness()
  const business = settings.status === 'ready' ? settings.business : createStorefrontBusiness()
  const adviceHref = 'https://formularioatenciononline.netlify.app/'
  const words = business.shortName.trim().split(/\s+/)
  const lead = words[0] || 'Elvis'
  const rest = words.slice(1).join(' ')
  const tagline = business.homepageTitle && business.homepageTitle !== business.fullName && business.homepageTitle !== business.shortName
    ? business.homepageTitle
    : 'Tu próximo auto, más cerca.'

  return (
    <div className="sf-home elv-home" data-flush-end>
      {/* ---------- Hero ---------- */}
      <section className="elv-hero" aria-labelledby="hero-title">
        <picture>
          <source media="(max-width: 767px)" srcSet="/images/elvis/salon-frente-movil.jpg" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={HERO_PHOTO} alt="" fetchPriority="high" decoding="async" className="absolute inset-0 size-full object-cover object-[60%_75%]" />
        </picture>
        <span className="elv-hero-shade" aria-hidden="true" />
        <span className="elv-hero-stripe" aria-hidden="true" />
        <Container className="relative flex min-h-[34rem] flex-col justify-center pb-28 pt-14 md:min-h-[38rem] md:pb-36">
          <p className="elv-kicker" data-edit="kicker">Calidad <span aria-hidden="true">•</span> Confianza <span aria-hidden="true">•</span> Respaldo</p>
          <h1 id="hero-title" className="mt-4">
            <span className="block text-[clamp(3rem,9vw,5.75rem)] font-semibold uppercase leading-none tracking-[0.12em]" style={{ color: 'var(--sf-bone)' }}>{lead}</span>
            {rest && <span className="sf-gold-text mt-2 block text-[clamp(1.6rem,5vw,3.25rem)] font-bold uppercase leading-none tracking-[0.12em]">{rest}</span>}
          </h1>
          <p className="elv-tagline mt-5" data-edit="heroTitulo">{tagline}</p>
          {business.homepageDescription && (
            <p className="mt-4 max-w-xl text-[0.95rem]" style={{ color: 'var(--sf-ink-2)' }} data-edit="heroTexto">{business.homepageDescription}</p>
          )}
          <Link href="/rey/club" className={`${clubFont.className} elv-club-hint mt-6`}>
            <span className="elv-club-nav">¿El Club de la Corona?</span>
            <span className="elv-club-hint-text">Sorteos y preventas solo para miembros →</span>
          </Link>
          <div className="mt-6 flex flex-wrap gap-3">
            <WhatsAppButton className="sf-btn sf-btn-outline min-h-12 rounded-[8px] px-6" />
            <a href={adviceHref} target="_blank" rel="noopener noreferrer" className="sf-btn sf-btn-outline min-h-12 rounded-[8px] px-6">
              <Zap className="size-5" aria-hidden="true" />Asesoramiento rápido
            </a>
          </div>
        </Container>
      </section>

      {/* ---------- Accesos rápidos ---------- */}
      <Container className="relative z-10 -mt-20 md:-mt-24">
        <nav aria-label="Accesos rápidos" className="elv-highlights">
          {HIGHLIGHTS.map(({ icon: Icon, title, text, href }) => (
            <Link key={title} href={href} className="elv-highlight group">
              <Icon className="size-9 shrink-0" strokeWidth={1.4} style={{ color: 'var(--sf-accent)' }} aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-[0.85rem] font-bold uppercase tracking-[0.04em] group-hover:text-[var(--sf-accent)]">{title}</span>
                <span className="mt-1 block text-[0.8rem] leading-snug" style={{ color: 'var(--sf-ink-2)' }}>{text}</span>
              </span>
            </Link>
          ))}
        </nav>
      </Container>

      {/* ---------- Marcas 0 km ---------- */}
      <section className="elv-band elv-section" aria-labelledby="brands-title">
        <Container className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="elv-eyebrow">0 km</p>
            <h2 id="brands-title" className="sf-display mt-2 text-[clamp(1.2rem,2.2vw,1.6rem)]">Marcas que comercializamos</h2>
          </div>
          <ul className="flex flex-wrap gap-2 md:max-w-[60%] md:justify-end">
            {ELVIS_ZERO_KM_BRANDS.map((brand) => (
              <li key={brand} className="rounded-full border px-4 py-1.5 text-[0.85rem] font-semibold uppercase tracking-[0.06em]" style={{ borderColor: 'oklch(0.8 0.115 85 / 0.35)' }}>{brand}</li>
            ))}
          </ul>
        </Container>
      </section>


      <HomeReviews />

    </div>
  )
}
