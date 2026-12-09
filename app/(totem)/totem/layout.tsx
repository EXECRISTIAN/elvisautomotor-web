import type { Metadata, Viewport } from 'next'
import { Montserrat } from 'next/font/google'

import '@/features/totem/totem.css'
import { FullscreenButton } from '@/features/totem/FullscreenButton'

const sans = Montserrat({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--totem-sans' })

export const metadata: Metadata = {
  title: 'Bienvenida · Elvis Automotores',
  robots: { index: false, follow: false },
}

// Pantalla táctil fija: sin zoom con los dedos y ocupando todo el alto.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#070707',
}

export default function TotemLayout({ children }: { children: React.ReactNode }) {
  return <div className={`totem ${sans.variable}`}>{children}<FullscreenButton /></div>
}
