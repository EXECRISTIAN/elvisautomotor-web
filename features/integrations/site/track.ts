// Envía un evento a todas las herramientas de analítica cargadas (las que no estén, se saltean).
type Params = Record<string, string | number | undefined>

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
    fbq?: (...args: unknown[]) => void
    plausible?: (event: string, options?: { props?: Params }) => void
    umami?: { track: (event: string, data?: Params) => void }
    clarity?: (...args: unknown[]) => void
  }
}

const META_EVENTS: Record<string, string> = { form_submit: 'Lead', contact_click: 'Contact' }

export function trackEvent(name: string, params: Params = {}) {
  if (typeof window === 'undefined') return
  const safe = (fn: () => void) => { try { fn() } catch {} }
  safe(() => window.gtag?.('event', name, params))
  safe(() => { if (!window.gtag && window.dataLayer) window.dataLayer.push({ event: name, ...params }) })
  safe(() => { if (window.fbq) META_EVENTS[name] ? window.fbq('track', META_EVENTS[name], params) : window.fbq('trackCustom', name, params) })
  safe(() => window.plausible?.(name, { props: params }))
  safe(() => window.umami?.track(name, params))
  safe(() => window.clarity?.('event', name))
}
