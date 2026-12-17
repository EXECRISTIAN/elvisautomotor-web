import type { Metadata, Viewport } from 'next'

import '@/features/movil/movil.css'
import { site } from '@/features/site'

export const metadata: Metadata = {
  title: site.apps.mobileName,
  description: `Clientes y consultas de ${site.brand.name} en el celular o la tablet.`,
  robots: { index: false, follow: false },
  manifest: '/movil/manifest.webmanifest',
  applicationName: site.apps.mobileName,
  appleWebApp: { capable: true, title: site.apps.mobileName, statusBarStyle: 'black-translucent' },
  icons: { apple: '/movil-icons/apple-touch-icon.png', icon: '/movil-icons/icon-192.png' },
  formatDetection: { telephone: false },
  // La app guardada en el teléfono sabe qué versión es (el service worker la lee de acá).
  other: { 'site-build': process.env.APP_BUILD || 'dev' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#070707' },
    { media: '(prefers-color-scheme: light)', color: '#f6f4ef' },
  ],
}

export default function MovilLayout({ children }: { children: React.ReactNode }) {
  return children
}
