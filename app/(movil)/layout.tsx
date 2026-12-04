import type { Metadata, Viewport } from 'next'

import '@/features/movil/movil.css'

export const metadata: Metadata = {
  title: 'Elvis Clientes',
  description: 'Clientes y consultas de Elvis Automotores en el celular o la tablet.',
  robots: { index: false, follow: false },
  manifest: '/movil/manifest.webmanifest',
  applicationName: 'Elvis Clientes',
  appleWebApp: { capable: true, title: 'Elvis Clientes', statusBarStyle: 'black-translucent' },
  icons: { apple: '/movil-icons/apple-touch-icon.png', icon: '/movil-icons/icon-192.png' },
  formatDetection: { telephone: false },
  // La app guardada en el teléfono sabe qué versión es (el service worker la lee de acá).
  other: { 'elvis-build': process.env.ELVIS_APP_BUILD || 'dev' },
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
