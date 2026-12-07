import Image from 'next/image'
import { CalendarClock, Handshake, MapPin, ShieldCheck, Store } from 'lucide-react'
import { Container } from '../components/Container'
import { SocialIcon } from '../components/SocialIcon'
import { BRAND_LOGOS, ELVIS_ABOUT, ELVIS_INFO, ELVIS_LINKS, ELVIS_ZERO_KM_BRANDS } from '../lib/elvisContent'

// Nosotros: quiénes somos y por qué todo se resuelve en persona, en el salón.
// El sitio no da precios, financiación ni tasaciones: eso se ve cara a cara.
const EN_EL_SALON = [
  { title: 'Precios', text: 'Cada unidad se cotiza en el momento, en el salón. No publicamos precios en la web.' },
  { title: 'Financiación', text: 'Trabajamos con Banco Nación y Banco Provincia. La consulta es presencial, personalizada y sin costo.' },
  { title: 'Tu usado', text: 'Lo tasamos viéndolo. Puedes venderlo o entregarlo como parte de pago de tu próximo auto.' },
]

const VALORES = [
  { icon: ShieldCheck, title: 'Respaldo', text: `Desde ${ELVIS_ABOUT.since} en Quilmes, con la misma dirección y la misma gente.` },
  { icon: Handshake, title: 'Trato directo', text: 'Las cosas importantes se hablan en persona. Por eso te esperamos en el salón.' },
  { icon: Store, title: 'Usados y 0 km', text: 'Una selección cuidada de usados y 0 km de las principales marcas.' },
]

export function NosotrosPage() {
  const years = new Date().getFullYear() - ELVIS_ABOUT.since
  return (
    <div className="elv-nos">
      <section className="elv-nos-hero" aria-labelledby="nos-title">
        <Image src="/images/elvis/salon-frente.jpg" alt="" fill unoptimized priority sizes="100vw" className="object-cover object-[50%_70%]" />
        <span className="elv-hero-shade" aria-hidden="true" />
        <Container className="relative py-20 md:py-28">
          <p className="elv-eyebrow">Nosotros</p>
          <h1 id="nos-title" className="sf-display mt-3 max-w-3xl text-[clamp(2rem,4.5vw,3.4rem)]">
            {years} años recibiendo a la gente <span className="sf-gold-text">en persona</span>
          </h1>
          <p className="mt-5 max-w-2xl text-[1.05rem] leading-relaxed" style={{ color: 'var(--sf-ink-2)' }} data-edit="nosotrosIntro">
            Somos Elvis Automotores, en Quilmes desde {ELVIS_ABOUT.since}. Compramos y vendemos usados y 0 km con seguridad, honestidad y eficiencia, y todo lo importante lo resolvemos cara a cara, en nuestro salón.
          </p>
        </Container>
      </section>

      <section className="elv-band elv-section" aria-labelledby="nos-valores">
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

      <section className="elv-band elv-section" aria-labelledby="nos-salon">
        <Container>
          <p className="elv-eyebrow">En el salón</p>
          <h2 id="nos-salon" className="sf-display mt-2 text-[clamp(1.5rem,3vw,2.1rem)]">Lo que se resuelve en persona</h2>
          <p className="mt-3 max-w-2xl" style={{ color: 'var(--sf-ink-2)' }}>
            En la web y en las redes te mostramos quiénes somos y las novedades. Precios, financiación y tasaciones, siempre en el salón.
          </p>
          <ol className="elv-nos-steps mt-8">
            {EN_EL_SALON.map((item, i) => (
              <li key={item.title}>
                <span className="elv-nos-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-[0.8rem]" style={{ color: 'var(--sf-ink-3)' }}>{ELVIS_INFO.noTransfers}</p>
        </Container>
      </section>

      <section className="elv-band elv-section" aria-labelledby="nos-visita">
        <Container className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <p className="elv-eyebrow">Visítanos</p>
            <h2 id="nos-visita" className="sf-display mt-2 text-[clamp(1.5rem,3vw,2.1rem)]">Andrés Baranda 2134, Quilmes</h2>
            <dl className="elv-nos-hours mt-6">
              <div><dt><CalendarClock className="size-4" aria-hidden="true" /> Lunes a viernes, 9 a 13 h</dt><dd>Sin cita, por orden de llegada.</dd></div>
              <div><dt><CalendarClock className="size-4" aria-hidden="true" /> Por la tarde</dt><dd>Solo con cita asignada por un vendedor.</dd></div>
              <div><dt><CalendarClock className="size-4" aria-hidden="true" /> Sábados y domingos</dt><dd>Cerrado.</dd></div>
            </dl>
            <p className="mt-3 text-[0.8rem]" style={{ color: 'var(--sf-ink-3)' }}>{ELVIS_ABOUT.hoursNote}</p>
            <a href={ELVIS_LINKS.maps} target="_blank" rel="noreferrer" className="sf-btn sf-btn-primary mt-6 rounded-[8px]"><MapPin className="size-4" aria-hidden="true" />Cómo llegar</a>
          </div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--sf-radius-md)]">
            <Image src="/images/elvis/salon-frente.jpg" alt="Frente del salón de Elvis Automotores" fill unoptimized sizes="(min-width: 1024px) 600px, 100vw" className="object-cover object-[50%_70%]" />
          </div>
        </Container>
      </section>

      <section className="elv-band elv-section" aria-labelledby="nos-marcas">
        <Container className="flex flex-col gap-8">
          <div>
            <p className="elv-eyebrow">0 km</p>
            <h2 id="nos-marcas" className="sf-display mt-2 text-[clamp(1.2rem,2.2vw,1.6rem)]">Marcas que comercializamos</h2>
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

      <section className="elv-band elv-section" aria-labelledby="nos-redes">
        <Container>
          <p className="elv-eyebrow">Novedades</p>
          <h2 id="nos-redes" className="sf-display mt-2 text-[clamp(1.5rem,3vw,2.1rem)]">Lo nuevo, primero en nuestras redes</h2>
          <p className="mt-3 max-w-2xl" style={{ color: 'var(--sf-ink-2)' }}>Unidades que llegan, entregas y lo que pasa en el salón. Síguenos para enterarte antes.</p>
          <ul className="elv-social-row mt-6" aria-label="Redes sociales">
            {ELVIS_LINKS.social.map((link) => (
              <li key={link.href}><a href={link.href} target="_blank" rel="noreferrer"><SocialIcon label={link.label} className="size-4 shrink-0" />{link.label}</a></li>
            ))}
            <li><a href={ELVIS_LINKS.whatsappChannel} target="_blank" rel="noreferrer"><SocialIcon label="whatsapp" className="size-4 shrink-0" />Canal de WhatsApp</a></li>
          </ul>
        </Container>
      </section>
    </div>
  )
}
