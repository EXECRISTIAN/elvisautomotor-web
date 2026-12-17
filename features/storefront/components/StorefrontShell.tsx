import type { CSSProperties, ReactNode } from 'react'
import '@/features/storefront/styles/signage.css'
import '@/features/storefront/styles/brand.css'
import { storefrontFont } from '@/features/site/fonts'
import { storefrontThemeVars } from '@/features/site/themes'
import { ComparisonBar } from './ComparisonBar'
import { Footer } from './Footer'
import { LocalSiteOverrides } from './LocalSiteOverrides'
import { Header } from './Header'
import { StorefrontBusinessProvider } from './StorefrontBusinessProvider'
import type { StorefrontSettingsState } from '../lib/business'

// Fuente y paleta del sitio: site.config.ts (theme.font / theme.preset / theme.overrides).
const display = storefrontFont
const themeVars = storefrontThemeVars()
const themeCss = Object.keys(themeVars).length
  ? `.storefront{${Object.entries(themeVars).map(([k, v]) => `${k}:${v}`).join(';')}}`
  : ''

type StorefrontBrandStyle = CSSProperties & {
  '--sf-logo-hue': string
}

function StorefrontUnavailable() {
  return (
    <div className={`storefront ${display.variable} min-h-screen`}>
      <main className="sf-container flex min-h-screen items-center justify-center py-16">
        <section className="max-w-md text-center" aria-live="polite">
          <h1 className="sf-display text-[length:var(--sf-text-2xl)]">No pudimos cargar esta página.</h1>
          <div className="sf-track mt-6">
            <a href="" className="sf-pill sf-pill-primary">Reintentar</a>
          </div>
        </section>
      </main>
    </div>
  )
}

export function StorefrontShell({
  children,
  settings,
}: {
  children: ReactNode
  settings: StorefrontSettingsState
}) {
  if (settings.status === 'error') {
    return <StorefrontUnavailable />
  }

  const { business } = settings
  const brandStyle: StorefrontBrandStyle = { '--sf-logo-hue': business.logoColor }

  return (
    <StorefrontBusinessProvider business={business}>
      <div
        className={`storefront ${display.variable} min-h-screen flex flex-col`}
        style={brandStyle}
      >
        {themeCss && <style dangerouslySetInnerHTML={{ __html: themeCss }} />}
        <LocalSiteOverrides />
        <Header />
        <main className="sf-main flex-1">{children}</main>
        <Footer />
        <ComparisonBar />
      </div>
    </StorefrontBusinessProvider>
  )
}
