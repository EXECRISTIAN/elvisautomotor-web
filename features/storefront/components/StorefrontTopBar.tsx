import { Montserrat } from 'next/font/google'
import type { CSSProperties } from 'react'
import '@/features/storefront/styles/signage.css'
import '@/features/storefront/styles/elvis.css'
import { Header } from './Header'
import { StorefrontBusinessProvider } from './StorefrontBusinessProvider'
import { loadStorefrontBusiness } from '../lib/data/storefront-business'

const display = Montserrat({ variable: '--font-storefront-display', subsets: ['latin'], weight: ['400', '500', '600', '700', '800'] })

// La barra superior del sitio, para secciones con su propio diseño (El Club / El Rey):
// así la barra es la misma en todo el proyecto.
export async function StorefrontTopBar() {
  const settings = await loadStorefrontBusiness()
  if (settings.status === 'error') return null
  const style = { '--sf-logo-hue': settings.business.logoColor } as CSSProperties
  return (
    <StorefrontBusinessProvider business={settings.business}>
      <div className={`storefront ${display.variable} sf-topbar-only`} style={style}>
        <Header />
      </div>
    </StorefrontBusinessProvider>
  )
}
