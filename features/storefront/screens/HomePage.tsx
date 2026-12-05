import Link from 'next/link'
import { BadgeCheck, CarFront, Clock, Handshake, Headset, Landmark, Mail, MapPin, Phone, ShieldCheck, Zap } from 'lucide-react'
import { Container } from '../components/Container'
import { HomeFaq, HomeReviews } from '../components/HomeReviewsFaq'
import { WhatsAppButton } from '../components/WhatsAppButton'
import { loadStorefrontBusiness } from '../lib/data/storefront-business'
import { createStorefrontBusiness } from '../lib/business'
import { clubFont } from '../lib/clubFont'
import { ELVIS_ABOUT, ELVIS_INFO, ELVIS_ZERO_KM_BRANDS } from '../lib/elvisContent'
import { WeekdayHours } from '../components/WeekdayHours'

// Fotos reales de Elvis: frente del salón (Google Maps, subida por la agencia, sep. 2026) e interior (Instagram).
const HERO_PHOTO = '/images/elvis/salon-frente.jpg'

const HIGHLIGHTS = [
  { icon: ShieldCheck, title: 'Compra segura', text: 'Transparencia y confianza en cada operación.', href: '/inventory' },
  { icon: Handshake, title: 'Venta a crédito', text: 'Financiación de hasta el 100%, sujeta a aprobación.', href: '/financing' },
  { icon: CarFront, title: 'Véndelo en Elvis', text: 'Compramos tu usado de forma ágil y segura.', href: '/trade-in' },
  { icon: Headset, title: 'Asesoramiento', text: 'Te acompañamos en todo el proceso.', href: '/contact' },
]

const BENEFITS = [
  { icon: BadgeCheck, title: `Desde ${ELVIS_ABOUT.since}`, text: 'Compra y venta de usados y 0 km con seguridad, honestidad y eficiencia.' },
  { icon: Landmark, title: 'Hasta 100% financiado', text: 'Entrega inmediata: el vehículo lo pagas mientras lo usas. Sujeto a calificación y aprobación crediticia.' },
  { icon: CarFront, title: 'Compramos tu usado', text: 'Resolvemos todo para que cobres tu dinero de manera ágil, segura e inmediata.' },
  { icon: Headset, title: 'Consulta gratuita', text: 'Consulta tu crédito de forma presencial, personalizada, inmediata y sin costo en nuestro salón.' },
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
  const address = [business.addressLine1, business.addressLine2].filter(Boolean)
  const hours = [
    ['Lunes a viernes', business.hoursMonFri],
    ['Sábados', business.hoursSaturday],
    ['Domingos', business.hoursSunday],
  ].filter(([, value]) => value)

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
      <section className="elv-band py-10" aria-labelledby="brands-title">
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

      {/* ---------- Beneficios ---------- */}
      <section className="elv-band py-16" aria-labelledby="benefits-title">
        <Container>
          <SectionTitle eyebrow={`Por qué ${business.shortName}`} title="Comprar con respaldo" id="benefits-title" />
          <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFITS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="elv-benefit">
                <Icon className="size-9" strokeWidth={1.3} style={{ color: 'var(--sf-accent)' }} aria-hidden="true" />
                <h3 className="mt-4 text-[0.95rem] font-bold uppercase tracking-[0.04em]">{title}</h3>
                <p className="mt-2 text-[0.9rem] leading-relaxed" style={{ color: 'var(--sf-ink-2)' }}>{text}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <HomeReviews />
      <HomeFaq />

      {/* ---------- Contacto ---------- */}
      <section className="py-16 md:py-20" aria-labelledby="contact-title">
        <Container className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-start">
          <div>
            <SectionTitle eyebrow="Contacto" title="Visítanos o escríbenos" id="contact-title" />
            <p className="mt-4 max-w-md" style={{ color: 'var(--sf-ink-2)' }}>
              {ELVIS_ABOUT.attention} {ELVIS_INFO.afternoon} {ELVIS_ABOUT.hoursNote} {ELVIS_INFO.contactPreference}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <WhatsAppButton className="sf-btn sf-btn-primary rounded-[8px]" />
              <Link href="/contact" className="sf-btn sf-btn-ghost rounded-[8px]">Formulario de contacto</Link>
            </div>
          </div>
          <dl className="elv-contact-grid">
            {address.length > 0 && (
              <div>
                <dt><MapPin className="size-5" aria-hidden="true" /> Dirección</dt>
                <dd>
                  {address.map((line) => <span key={line} className="block">{line}</span>)}
                  {business.directionsHref && (
                    <a href={business.directionsHref} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[var(--sf-accent)] underline-offset-4 hover:underline">Cómo llegar</a>
                  )}
                </dd>
              </div>
            )}
            {business.phoneDisplay && (
              <div>
                <dt><Phone className="size-5" aria-hidden="true" /> Teléfono</dt>
                <dd><a href={business.phoneHref} className="hover:text-[var(--sf-accent)]">{business.phoneDisplay}</a></dd>
              </div>
            )}
            {business.salesEmail && (
              <div>
                <dt><Mail className="size-5" aria-hidden="true" /> Email</dt>
                <dd><a href={`mailto:${business.salesEmail}`} className="break-all hover:text-[var(--sf-accent)]">{business.salesEmail}</a></dd>
              </div>
            )}
            {hours.length > 0 && (
              <div>
                <dt><Clock className="size-5" aria-hidden="true" /> Horarios</dt>
                <dd>{hours.map(([label, value]) => <span key={label} className="block">{label}: {label === 'Lunes a viernes' ? <WeekdayHours value={String(value)} /> : value}</span>)}</dd>
              </div>
            )}
            {address.length === 0 && !business.phoneDisplay && !business.salesEmail && hours.length === 0 && (
              <div>
                <dt><MapPin className="size-5" aria-hidden="true" /> Datos de contacto</dt>
                <dd>Usa el formulario de contacto y te respondemos a la brevedad.</dd>
              </div>
            )}
          </dl>
        </Container>
      </section>
    </div>
  )
}
