// Logo del sitio, armado desde site.config.ts:
//  - brand.logo.image: logo completo propio (SVG/PNG en /public).
//  - brand.logo.mark: isotipo propio; si no hay, un monograma con las iniciales.
//  - Si no hay logo completo: isotipo + nombre en texto (primera palabra grande, resto debajo).
// No usa hooks: sirve en el sitio, el panel, el tótem y la TV.

import { site } from './index'

export function initials(name: string) {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '?').slice(0, 2)).toUpperCase()
}

export function splitName(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return { lead: words[0] || name, rest: words.slice(1).join(' ') }
}

export function SiteMark({ className, name = site.brand.name, title }: { className?: string; name?: string; title?: string }) {
  const label = title ?? name
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const }
  if (site.brand.logo.mark) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={site.brand.logo.mark} alt={label || ''} className={className} />
  }
  return (
    <svg viewBox="0 0 64 64" className={className} {...a11y}>
      <rect x="2" y="2" width="60" height="60" rx="10" fill="none" stroke="var(--site-accent, currentColor)" strokeWidth="3" />
      <text x="32" y="41" textAnchor="middle" fontSize="24" fontWeight="700" fill="currentColor"
        style={{ fontFamily: 'var(--font-storefront-display), system-ui, sans-serif', letterSpacing: '0.04em' }}>
        {initials(name)}
      </text>
    </svg>
  )
}

export function SiteLogo({
  variant = 'full',
  className,
  name = site.brand.name,
  title,
}: {
  variant?: 'full' | 'mark'
  className?: string
  name?: string
  title?: string
}) {
  const label = title ?? name
  if (variant === 'mark') return <SiteMark className={className} name={name} title={label} />
  if (site.brand.logo.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={site.brand.logo.image} alt={label || ''} className={className} />
  }
  const { lead, rest } = splitName(name)
  return (
    <span className={`site-logo ${className || ''}`} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <SiteMark className="site-logo-mark" name={name} title="" />
      <span className="site-logo-text" aria-hidden="true">
        <span className="site-logo-lead">{lead}</span>
        {rest && <span className="site-logo-rest">{rest}</span>}
      </span>
    </span>
  )
}
