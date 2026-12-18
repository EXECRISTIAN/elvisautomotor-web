'use client'

import Image from 'next/image'
import { ArrowUpRight, Phone } from 'lucide-react'
import { Container } from '../components/Container'
import { PageHeader } from '../components/PageHeader'
import { WeekdayHours } from '../components/WeekdayHours'
import { useStorefrontBusiness } from '../components/StorefrontBusinessProvider'
import { site } from '@/features/site'

// Contacto: dirección, horarios y teléfono cargados en el panel (Configuración).
export function ContactPage() {
  const business = useStorefrontBusiness()
  const rows = [
    { label: 'Lunes a viernes', value: business.hoursMonFri ? <WeekdayHours value={business.hoursMonFri} /> : '—' },
    { label: 'Sábados', value: business.hoursSaturday || 'Cerrado' },
    { label: 'Domingos', value: business.hoursSunday || 'Cerrado' },
  ]
  return (
    <>
      <PageHeader title="Contacto" />
      <section className="py-[var(--sf-space-xl)]">
        <Container className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-start">
          <div>
            <p className="sb-eyebrow">La agencia</p>
            <h2 className="sf-display mt-2 text-[clamp(1.5rem,3vw,2.1rem)]">{business.addressLine1 || business.shortName}</h2>
            {business.addressLine2 && <p className="sf-muted mt-1">{business.addressLine2}</p>}
            <div className="mt-6 flex flex-wrap gap-2">
              {business.directionsHref && (
                <a href={business.directionsHref} target="_blank" rel="noreferrer" className="sf-btn sf-btn-primary min-h-12 rounded-[8px]">Abrir en el mapa<ArrowUpRight className="size-4" aria-hidden="true" /></a>
              )}
              {business.phoneHref && business.phoneDisplay && (
                <a href={business.phoneHref} className="sf-btn sf-btn-outline min-h-12 rounded-[8px]"><Phone className="size-4" aria-hidden="true" /><span className="sf-figure">{business.phoneDisplay}</span></a>
              )}
            </div>
            <h3 className="mt-10 font-bold">Horarios</h3>
            <dl className="mt-3">
              {rows.map((r) => (
                <div key={r.label} className="flex flex-wrap items-baseline justify-between gap-x-4 border-b py-3 text-[length:var(--sf-text-sm)]" style={{ borderColor: 'var(--sf-rule)' }}>
                  <dt className="sf-muted">{r.label}</dt><dd className="ml-auto text-right">{r.value}</dd>
                </div>
              ))}
            </dl>
            {site.content.contactNote && <p className="sf-muted mt-3 text-[0.8rem]">{site.content.contactNote}</p>}
          </div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--sf-radius-md)]">
            <Image src={site.images.about} alt={`${business.shortName}`} fill unoptimized sizes="(min-width: 1024px) 600px, 100vw" className="object-cover object-[50%_70%]" />
          </div>
        </Container>
      </section>
    </>
  )
}
