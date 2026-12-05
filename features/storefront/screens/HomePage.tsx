import Link from 'next/link'
import { Container } from '../components/Container'
import { HomeReviews } from '../components/HomeReviewsFaq'
import { loadStorefrontBusiness } from '../lib/data/storefront-business'
import { createStorefrontBusiness } from '../lib/business'
import { clubFont } from '../lib/clubFont'
import { ELVIS_ABOUT, ELVIS_ZERO_KM_BRANDS } from '../lib/elvisContent'

// Fotos reales de Elvis: frente del salón (Google Maps, subida por la agencia, sep. 2026) e interior (Instagram).
// Logos en blanco (fondo negro). Fuente: Simple Icons y car-logos-dataset.
const BRAND_LOGOS: Record<string, string | undefined> = {
  Peugeot: '/images/marcas-bn/peugeot.svg', 'Citroën': '/images/marcas-bn/citroen.svg', Volkswagen: '/images/marcas-bn/volkswagen.svg',
  Renault: '/images/marcas-bn/renault.svg', Fiat: '/images/marcas-bn/fiat.svg', Toyota: '/images/marcas-bn/toyota.svg',
  Chevrolet: '/images/marcas-bn/chevrolet.svg', Jetour: '/images/marcas-bn/jetour.png', Baic: '/images/marcas-bn/baic-icono.png', Chery: '/images/marcas-bn/chery-icono.png',
}

const HERO_PHOTO = '/images/elvis/salon-frente.jpg'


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
        <Container className="relative flex min-h-[34rem] flex-col justify-center pb-14 pt-14 md:min-h-[38rem] md:pb-16">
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
            <span className="elv-club-hint-text">Juegos, sorteos, rifas, subastas, ofertas, preventa y eventos solo para miembros →</span>
          </Link>
        </Container>
      </section>

      {/* ---------- Marcas 0 km ---------- */}
      <section className="elv-band elv-section" aria-labelledby="brands-title">
        <Container className="flex flex-col gap-8">
          <div>
            <p className="elv-eyebrow elv-eyebrow-line">0 km</p>
            <h2 id="brands-title" className="sf-display mt-2 text-[clamp(1.2rem,2.2vw,1.6rem)]">Marcas que comercializamos</h2>
          </div>
          <ul className="elv-brand-grid">
            {ELVIS_ZERO_KM_BRANDS.map((brand) => (
              <li key={brand} data-brand={brand.toLowerCase()}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {BRAND_LOGOS[brand] && <img src={BRAND_LOGOS[brand]} alt="" aria-hidden="true" />}
                <span>{brand}</span>
              </li>
            ))}
          </ul>
        </Container>
      </section>


      <HomeReviews />

    </div>
  )
}
