import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { isEnabled, isPathEnabled, site } from '@/features/site'
import { splitName } from '@/features/site/SiteLogo'
import { Container } from '../components/Container'
import { HomeFaq, HomeReviews } from '../components/HomeReviewsFaq'
import { loadStorefrontBusiness } from '../lib/data/storefront-business'
import { createStorefrontBusiness } from '../lib/business'
import { clubFont } from '../lib/clubFont'
import { BRAND_LOGOS } from '../lib/brandLogos'

// Portada: imágenes y textos de site.config.ts; accesos solo a los módulos encendidos.
const SHORTCUTS = [
  { href: '/inventory', title: 'Autos disponibles', text: 'Usados y 0 km con fotos, precio y ficha completa.' },
  { href: '/ofertas', title: 'Ofertas', text: 'Precios especiales y ofertas que bajan con el tiempo.' },
  { href: '/financing', title: 'Financiación', text: 'Simula tu cuota y envía tu consulta de crédito.' },
  { href: '/trade-in', title: site.content.tradeInTitle, text: 'Cotiza tu usado o entrégalo como parte de pago.' },
  { href: '/test-drive', title: 'Prueba de manejo', text: 'Reserva día y horario para probar el auto.' },
  { href: '/service', title: 'Taller', text: 'Turnos de service y mantenimiento.' },
]

export async function HomePage() {
  const settings = await loadStorefrontBusiness()
  const business = settings.status === 'ready' ? settings.business : createStorefrontBusiness()
  const { lead, rest } = splitName(business.shortName)
  const tagline = business.homepageTitle && business.homepageTitle !== business.fullName && business.homepageTitle !== business.shortName
    ? business.homepageTitle
    : site.brand.tagline
  const shortcuts = SHORTCUTS.filter((item) => isPathEnabled(item.href))
  const brands = site.content.featuredBrands

  return (
    <div className="sf-home sb-home" data-flush-end>
      {/* ---------- Hero ---------- */}
      <section className="sb-hero" aria-labelledby="hero-title">
        <picture>
          {site.images.heroMobile && <source media="(max-width: 767px)" srcSet={site.images.heroMobile} />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={site.images.hero} alt="" fetchPriority="high" decoding="async" className="absolute inset-0 size-full object-cover object-[60%_75%]" />
        </picture>
        <span className="sb-hero-shade" aria-hidden="true" />
        <span className="sb-hero-stripe" aria-hidden="true" />
        <Container className="relative flex min-h-[34rem] flex-col justify-center pb-14 pt-14 md:min-h-[38rem] md:pb-16">
          <p className="sb-kicker" data-edit="kicker">Calidad <span aria-hidden="true">•</span> Confianza <span aria-hidden="true">•</span> Respaldo</p>
          <h1 id="hero-title" className="mt-4">
            <span className="block text-[clamp(3rem,9vw,5.75rem)] font-semibold uppercase leading-none tracking-[0.12em]" style={{ color: 'var(--sf-bone)' }}>{lead}</span>
            {rest && <span className="sf-gold-text mt-2 block text-[clamp(1.6rem,5vw,3.25rem)] font-bold uppercase leading-none tracking-[0.12em]">{rest}</span>}
          </h1>
          <p className="sb-tagline mt-5" data-edit="heroTitulo">{tagline}</p>
          {business.homepageDescription && (
            <p className="mt-4 max-w-xl text-[0.95rem]" style={{ color: 'var(--sf-ink-2)' }} data-edit="heroTexto">{business.homepageDescription}</p>
          )}
          {isEnabled('apps.club') && (
            <Link href="/club" className={`${clubFont.className} sb-club-hint mt-6`}>
              <span className="sb-club-nav">{site.apps.clubName}</span>
              <span className="sb-club-hint-text">Accede y descubre →</span>
            </Link>
          )}
        </Container>
      </section>

      {/* ---------- Accesos a los módulos encendidos ---------- */}
      {shortcuts.length > 0 && (
        <section className="sb-band sb-section" aria-labelledby="shortcuts-title">
          <Container>
            <h2 id="shortcuts-title" className="sr-only">Accesos</h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shortcuts.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="group flex h-full flex-col gap-2 rounded-[10px] border p-5 transition-colors hover:border-[var(--sf-accent)]" style={{ borderColor: 'var(--sf-rule)', background: 'var(--sf-paper)' }}>
                    <span className="flex items-center justify-between text-[0.95rem] font-bold uppercase tracking-[0.06em]">
                      {item.title}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" style={{ color: 'var(--sf-accent)' }} aria-hidden="true" />
                    </span>
                    <span className="text-[0.9rem]" style={{ color: 'var(--sf-ink-2)' }}>{item.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {/* ---------- Marcas ---------- */}
      {brands.length > 0 && (
        <section className="sb-band sb-section" aria-labelledby="brands-title">
          <Container className="flex flex-col gap-8">
            <div>
              <p className="sb-eyebrow sb-eyebrow-line">0 km</p>
              <h2 id="brands-title" className="sf-display mt-2 text-[clamp(1.2rem,2.2vw,1.6rem)]">Marcas que comercializamos</h2>
            </div>
            <ul className="sb-brand-grid">
              {brands.map((brand) => (
                <li key={brand} data-brand={brand.toLowerCase()}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {BRAND_LOGOS[brand] && <img src={BRAND_LOGOS[brand]} alt="" aria-hidden="true" />}
                  <span>{brand}</span>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      <HomeReviews />
      <HomeFaq />
    </div>
  )
}
