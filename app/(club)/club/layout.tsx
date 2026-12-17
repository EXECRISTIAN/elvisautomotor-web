import type { Metadata } from 'next'
import { Cormorant_Garamond, Montserrat } from 'next/font/google'

import { StorefrontTopBar } from '@/features/storefront/components/StorefrontTopBar'
import { SocialIcon } from '@/features/storefront/components/SocialIcon'
import { site } from '@/features/site'
import { SiteIntegrations } from '@/features/integrations/site/SiteIntegrations'
import '@/features/club/club.css'

const serif = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500', '600'], style: ['normal', 'italic'], variable: '--club-serif' })
const sans = Montserrat({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--club-sans' })

export const metadata: Metadata = {
  title: `${site.apps.clubName} · ${site.brand.name}`,
  description: 'Ven a la agencia. Algunas cosas no se publican.',
  robots: { index: false, follow: false },
}

const SOCIAL = site.social.slice(0, 4)

export const dynamic = 'force-dynamic'

export default function ClubLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`club ${serif.variable} ${sans.variable}`}>
      <StorefrontTopBar />
      <main>{children}</main>
      <footer className="club-foot">
        <div className="club-social">
          {SOCIAL.map((s) => (
            <a key={s.href} href={s.href} target="_blank" rel="noreferrer" aria-label={s.label}><SocialIcon label={s.label} className="size-5" /></a>
          ))}
        </div>
        <p>© {site.brand.name}</p>
        {site.contact.whatsappChannel && <a className="club-channel" href={site.contact.whatsappChannel} target="_blank" rel="noreferrer"><SocialIcon label="whatsapp" className="size-4" />Canal de WhatsApp</a>}
      </footer>
      <SiteIntegrations />
    </div>
  )
}
