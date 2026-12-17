'use client'

// Analítica del sitio público. Carga solo los servicios con id en site.config.ts. Si el aviso de
// cookies está encendido, los que usan cookies (Google, Meta, Clarity) esperan a que el visitante
// acepte; Plausible y Umami no usan cookies y se cargan siempre.
import Script from 'next/script'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import type { AnalyticsIds } from '@/features/site/types'
import { trackEvent } from './track'

const CONSENT_KEY = 'site:cookie-consent'
const OPEN_EVENT = 'site:cookie-preferences'
type Consent = 'granted' | 'denied' | null

function readConsent(): Consent {
  try {
    const value = localStorage.getItem(CONSENT_KEY)
    return value === 'granted' || value === 'denied' ? value : null
  } catch {
    return null
  }
}

/** Vuelve a mostrar el aviso de cookies (enlace "Preferencias de cookies" del pie). */
export function openCookiePreferences() {
  window.dispatchEvent(new Event(OPEN_EVENT))
}

const js = (value: string) => JSON.stringify(value)

export function Analytics({ ids, askConsent }: { ids: AnalyticsIds; askConsent: boolean }) {
  const pathname = usePathname()
  const [consent, setConsent] = useState<Consent>(null)
  const [ready, setReady] = useState(false)
  const [showBanner, setShowBanner] = useState(false)

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const stored = readConsent()
      setConsent(stored)
      setShowBanner(askConsent && stored === null)
      setReady(true)
    })
    const open = () => setShowBanner(true)
    window.addEventListener(OPEN_EVENT, open)
    return () => { cancelAnimationFrame(id); window.removeEventListener(OPEN_EVENT, open) }
  }, [askConsent])

  // Eventos útiles sin tocar cada pantalla: clics a WhatsApp/teléfono/email y formularios enviados.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!link) return
      const href = link.getAttribute('href') || ''
      const method = /wa\.me|whatsapp/i.test(href) ? 'whatsapp' : href.startsWith('tel:') ? 'phone' : href.startsWith('mailto:') ? 'email' : ''
      if (method) trackEvent('contact_click', { method, page: location.pathname })
    }
    const onSubmit = (event: SubmitEvent) => {
      const form = event.target as HTMLFormElement | null
      trackEvent('form_submit', { form: form?.getAttribute('name') || form?.id || location.pathname })
    }
    document.addEventListener('click', onClick, true)
    document.addEventListener('submit', onSubmit, true)
    return () => { document.removeEventListener('click', onClick, true); document.removeEventListener('submit', onSubmit, true) }
  }, [])

  // Meta no registra solo los cambios de página de una app de una sola página.
  useEffect(() => {
    try { window.fbq?.('track', 'PageView') } catch {}
  }, [pathname])

  const allowCookies = !askConsent || consent === 'granted'
  const choose = (value: 'granted' | 'denied') => {
    try { localStorage.setItem(CONSENT_KEY, value) } catch {}
    setConsent(value)
    setShowBanner(false)
    if (value === 'denied' && consent === 'granted') location.reload()
  }

  return (
    <>
      {ids.plausibleDomain && <Script defer data-domain={ids.plausibleDomain} src="https://plausible.io/js/script.js" strategy="afterInteractive" />}
      {ids.umamiId && ids.umamiSrc && <Script defer data-website-id={ids.umamiId} src={ids.umamiSrc} strategy="afterInteractive" />}
      {ready && allowCookies && (
        <>
          {ids.ga4 && (
            <>
              <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ids.ga4)}`} strategy="afterInteractive" />
              <Script id="site-ga4" strategy="afterInteractive">
                {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config',${js(ids.ga4)});`}
              </Script>
            </>
          )}
          {ids.gtm && (
            <Script id="site-gtm" strategy="afterInteractive">
              {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${js(ids.gtm)});`}
            </Script>
          )}
          {ids.metaPixel && (
            <Script id="site-meta-pixel" strategy="afterInteractive">
              {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${js(ids.metaPixel)});fbq('track','PageView');`}
            </Script>
          )}
          {ids.clarity && (
            <Script id="site-clarity" strategy="afterInteractive">
              {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script",${js(ids.clarity)});`}
            </Script>
          )}
        </>
      )}
      {showBanner && (
        <div className="site-cookie-banner" role="dialog" aria-live="polite" aria-label="Aviso de cookies">
          <p>Usamos cookies para medir las visitas y mejorar el sitio. Puedes aceptarlas o seguir sin ellas.</p>
          <div className="site-cookie-actions">
            <button type="button" className="site-cookie-btn" onClick={() => choose('denied')}>Rechazar</button>
            <button type="button" className="site-cookie-btn site-cookie-btn-primary" onClick={() => choose('granted')}>Aceptar</button>
          </div>
        </div>
      )}
    </>
  )
}

export function CookiePreferencesButton({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={openCookiePreferences}>
      Preferencias de cookies
    </button>
  )
}
