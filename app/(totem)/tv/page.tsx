import type { Metadata, Viewport } from 'next'

import { TvDisplay } from '@/features/tv/TvDisplay'
import { site } from '@/features/site'

export const metadata: Metadata = { title: site.apps.tvName, robots: { index: false, follow: false } }
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false, themeColor: '#000000' }

// Pantalla para Smart TV (app de Android TV o navegador). Muestra la pantalla de turnos o el tótem
// con la orientación, el tema y el fondo de esta pantalla, y toma sola los cambios del panel.
export default function TvPage() {
  return <TvDisplay />
}
