import type { CSSProperties } from 'react'
import '@/features/storefront/styles/signage.css'
import '@/features/storefront/styles/brand.css'
import { Header } from './Header'
import { StorefrontBusinessProvider } from './StorefrontBusinessProvider'
import { loadStorefrontBusiness } from '../lib/data/storefront-business'
import { storefrontFont } from '@/features/site/fonts'
import { storefrontThemeVars } from '@/features/site/themes'

const display = storefrontFont
const themeVars = storefrontThemeVars()
const themeCss = Object.keys(themeVars).length
  ? `.storefront{${Object.entries(themeVars).map(([k, v]) => `${k}:${v}`).join(';')}}`
  : ''

// La barra superior del sitio, para secciones con su propio diseño (el club):
// así la barra es la misma en todo el proyecto.
export async function StorefrontTopBar() {
  const settings = await loadStorefrontBusiness()
  if (settings.status === 'error') return null
  const style = { '--sf-logo-hue': settings.business.logoColor } as CSSProperties
  return (
    <StorefrontBusinessProvider business={settings.business}>
      <div className={`storefront ${display.variable} sf-topbar-only`} style={style}>
        {themeCss && <style dangerouslySetInnerHTML={{ __html: themeCss }} />}
        <Header />
      </div>
    </StorefrontBusinessProvider>
  )
}
