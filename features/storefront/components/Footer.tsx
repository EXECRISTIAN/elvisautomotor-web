'use client'

import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { Container } from './Container'
import { SocialIcon } from './SocialIcon'
import { WhatsAppButton } from './WhatsAppButton'
import { isPathEnabled, site } from '@/features/site'
import { needsCookieConsent } from '@/features/integrations/site/config'
import { CookiePreferencesButton } from '@/features/integrations/site/Analytics'
import { BrandMark } from './BrandMark'
import { useStorefrontBusiness } from './StorefrontBusinessProvider'

export function Footer(_props: { branding?: boolean } = {}) {
  const year = new Date().getFullYear()
  const business = useStorefrontBusiness()
  const hours = [
    { label: 'Lun–Vie', value: business.hoursMonFri },
    { label: 'Sáb', value: business.hoursSaturday },
    { label: 'Dom', value: business.hoursSunday },
  ].filter((row) => row.value)
  const hasAddress = business.addressLine1 || business.addressLine2
  const socialLinks = [...site.social, ...(site.contact.whatsappChannel ? [{ label: 'Canal de WhatsApp', href: site.contact.whatsappChannel }] : [])]

  return (
    <footer className="sf-band border-t" style={{ borderColor: 'var(--sf-rule-dark)' }}>
      <Container className="py-[var(--sf-space-xl)]">
        <div className="grid gap-8 md:grid-cols-[1.4fr_1fr] md:items-start">
          <div className="min-w-0">
            <BrandMark size="lg" />
            {hasAddress && (
              <p className="mt-4 text-[length:var(--sf-text-sm)]" style={{ color: 'var(--sf-on-dark-2)' }}>
                {[business.addressLine1, business.addressLine2].filter(Boolean).join(', ')}
              </p>
            )}
            {hours.length > 0 && (
              <p className="mt-1 text-[length:var(--sf-text-sm)]" style={{ color: 'var(--sf-on-dark-2)' }}>
                {hours.map((row) => `${row.label}: ${row.value}`).join(' · ')}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {business.directionsHref && (
                <a href={business.directionsHref} target="_blank" rel="noreferrer" className="sf-btn sf-btn-primary sf-btn-sm min-h-11">
                  Cómo llegar
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </a>
              )}
              {business.phoneHref && business.phoneDisplay && (
                <a href={business.phoneHref} className="sf-btn sf-btn-ghost sf-btn-sm min-h-11"><span className="sf-figure">{business.phoneDisplay}</span></a>
              )}
              <WhatsAppButton className="sf-btn sf-btn-outline sf-btn-sm min-h-11" />
            </div>
          </div>
          {socialLinks.length > 0 && (
            <div className="min-w-0">
              <p className="sf-eyebrow mb-3">Síguenos</p>
              <ul className="sb-social-row" aria-label="Redes sociales">
                {socialLinks.map((link) => (
                  <li key={link.href}><a href={link.href} target="_blank" rel="noreferrer"><SocialIcon label={link.label} className="size-4 shrink-0" />{link.label}</a></li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="mt-8 flex flex-col gap-2 border-t pt-5 text-[length:var(--sf-text-xs)] sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: 'var(--sf-rule-dark)', color: 'var(--sf-on-dark-2)' }}>
          <p>© {year} {business.fullName.replace(/\.$/, '')}.{site.content.footerNote ? ` ${site.content.footerNote}` : ''}</p>
          <div className="flex flex-wrap items-center gap-x-5">
            {needsCookieConsent() && <CookiePreferencesButton className="site-cookie-link inline-flex min-h-11 items-center !no-underline transition-opacity hover:opacity-70" />}
            {isPathEnabled('/terminos') && <Link href="/terminos" className="inline-flex min-h-11 items-center transition-opacity hover:opacity-70">Términos y condiciones</Link>}
          </div>
        </div>
      </Container>
    </footer>
  )
}
