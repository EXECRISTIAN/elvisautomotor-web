import type { Metadata } from 'next'
import { Cormorant_Garamond, Montserrat } from 'next/font/google'

import { StorefrontTopBar } from '@/features/storefront/components/StorefrontTopBar'
import { SocialIcon } from '@/features/storefront/components/SocialIcon'
import { ELVIS_LINKS } from '@/features/storefront/lib/elvisContent'
import '@/features/rey/rey.css'

const serif = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500', '600'], style: ['normal', 'italic'], variable: '--rey-serif' })
const sans = Montserrat({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--rey-sans' })

export const metadata: Metadata = {
  title: 'Elvis Automotores',
  description: 'Ven a la agencia. Algunas cosas no se publican.',
  robots: { index: false, follow: false },
}

const SOCIAL = ELVIS_LINKS.social.filter((s) => ['Instagram', 'Facebook', 'TikTok'].includes(s.label))

export const dynamic = 'force-dynamic'

export default function ReyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`rey ${serif.variable} ${sans.variable}`}>
      <StorefrontTopBar />
      <main>{children}</main>
      <footer className="rey-foot">
        <div className="rey-social">
          {SOCIAL.map((s) => (
            <a key={s.href} href={s.href} target="_blank" rel="noreferrer" aria-label={s.label}><SocialIcon label={s.label} className="size-5" /></a>
          ))}
        </div>
        <p>© Elvis Automotores · Quilmes</p>
        <a className="rey-channel" href={ELVIS_LINKS.whatsappChannel} target="_blank" rel="noreferrer"><SocialIcon label="whatsapp" className="size-4" />Canal de WhatsApp</a>
      </footer>
    </div>
  )
}
