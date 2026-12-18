// Tipos de la configuración del sitio (site.config.ts). Ver docs/SITIO.md.

export type SocialLink = { label: string; href: string }
export type FaqItem = { q: string; a: string }
export type Review = { initials: string; name: string; when: string; text: string }

export type ThemePreset = 'noche' | 'grafito' | 'claro'

export type SiteFeatures = {
  /** Páginas del sitio público. */
  storefront: {
    inventory: boolean
    offers: boolean
    financing: boolean
    precalificador: boolean
    tradeIn: boolean
    testDrive: boolean
    service: boolean
    compare: boolean
    about: boolean
    contact: boolean
    account: boolean
    terms: boolean
    photoCredits: boolean
    reviews: boolean
    faq: boolean
    whatsappButton: boolean
    /** Panel y área de clientes que funcionan sin servidor (muestra offline / localStorage). */
    localPanel: boolean
  }
  /** Aplicaciones y pantallas adicionales. */
  apps: {
    /** Tótem de bienvenida (/totem) y pantalla de turnos (/totem/pantalla). */
    totem: boolean
    /** Pantallas Smart TV (/tv) y su asistente (/tv-app). */
    tv: boolean
    /** App instalable para el personal en el celular (/movil). */
    mobile: boolean
    /** Club de miembros (/club). */
    club: boolean
  }
  /** Módulos del panel de administración (/dashboard). */
  platform: {
    overview: boolean
    vehicles: boolean
    deals: boolean
    analytics: boolean
    crm: boolean
    testDrives: boolean
    tradeIns: boolean
    progressiveOffers: boolean
    customers: boolean
    finance: boolean
    banks: boolean
    financingPlans: boolean
    delivery: boolean
    payments: boolean
    accounting: boolean
    service: boolean
    parts: boolean
    users: boolean
    organization: boolean
    catalog: boolean
    reports: boolean
    integrations: boolean
    apiKeys: boolean
  }
  /** Integraciones técnicas. */
  integrations: {
    /** Asistente de IA en el panel (/api/completion) y servidor MCP. */
    ai: boolean
    /** API pública REST (/api/v1). */
    publicApi: boolean
    /** Cobros online (reservas y facturas con pasarela de pago). */
    onlinePayments: boolean
    /** Analítica y píxeles del sitio público (Google Analytics, Tag Manager, Meta, Clarity, Plausible, Umami). */
    analytics: boolean
    /** Aviso de cookies: la analítica se carga recién cuando el visitante acepta. */
    cookieConsent: boolean
    /** Anti-spam invisible en los formularios públicos (Cloudflare Turnstile o reCAPTCHA v3). */
    captcha: boolean
    /** Asistente de IA en el sitio público (usa la IA configurada en Panel → Integraciones). */
    aiAssistant: boolean
    /** Chat de terceros en el sitio público (Tawk.to, Crisp, Tidio). */
    chatWidget: boolean
    /** Código propio en el <head> del sitio público (site.config.ts → integrations.customHead). */
    customScripts: boolean
    /** Estado del servidor en /api/health (para monitoreo y balanceadores). */
    healthCheck: boolean
  }
}

export type AnalyticsIds = {
  /** Google Analytics 4: "G-XXXXXXX". */
  ga4: string
  /** Google Tag Manager: "GTM-XXXXXXX". */
  gtm: string
  /** Meta (Facebook/Instagram) Pixel: número. */
  metaPixel: string
  /** Microsoft Clarity: id del proyecto. */
  clarity: string
  /** Plausible: dominio registrado (ej. "midominio.com"). */
  plausibleDomain: string
  /** Umami: id del sitio y dirección del script (ej. "https://cloud.umami.is/script.js"). */
  umamiId: string
  umamiSrc: string
}

export type SiteIntegrations = {
  analytics: AnalyticsIds
  captcha: {
    /** '' = apagado. La clave secreta va en la variable CAPTCHA_SECRET_KEY. */
    provider: '' | 'turnstile' | 'recaptcha'
    siteKey: string
  }
  aiAssistant: {
    /** Nombre que ve el visitante. */
    name: string
    greeting: string
    /** Indicaciones extra para el asistente (tono, qué ofrecer, qué evitar). */
    instructions: string
  }
  chatWidget: {
    /** '' = apagado. */
    provider: '' | 'tawk' | 'crisp' | 'tidio'
    /** Tawk: "propertyId/widgetId" · Crisp: website id · Tidio: clave pública. */
    id: string
  }
  /** HTML que se agrega tal cual al <head> del sitio público (solo código de confianza). */
  customHead: string
}

export type FeatureGroup = keyof SiteFeatures
export type FeatureKey = {
  [G in FeatureGroup]: `${G}.${Extract<keyof SiteFeatures[G], string>}`
}[FeatureGroup]

export type SiteConfig = {
  /** Identificador corto (minúsculas, sin espacios): prefijo de cachés, archivos exportados, etc. */
  id: string
  brand: {
    /** Nombre comercial. */
    name: string
    /** Razón social (contratos, comprobantes, pie de página). */
    legalName: string
    /** Bajada corta debajo del nombre. */
    tagline: string
    /** Descripción para buscadores y redes. */
    description: string
    logo: {
      /** Logo completo (SVG/PNG en /public). Vacío: se arma con el nombre en texto. */
      image: string
      /** Isotipo cuadrado (SVG/PNG en /public). Vacío: se usa el ícono de Configuración del panel. */
      mark: string
    }
    favicon: string
  }
  domain: {
    /** URL pública canónica, sin barra final. */
    url: string
  }
  locale: {
    lang: string
    currency: string
    timezone: string
  }
  theme: {
    preset: ThemePreset
    /** Variables CSS del sitio público que se pisan (ej. { '--sf-accent': '#1e88e5' }). */
    overrides: Record<string, string>
    /** Fuente de Google Fonts para títulos y textos del sitio público. */
    font: 'Montserrat' | 'Inter' | 'Poppins' | 'Outfit'
  }
  images: {
    hero: string
    heroMobile: string
    share: string
    about: string
  }
  contact: {
    /** Enlace de Google Maps. Vacío: se arma la búsqueda con la dirección cargada en el panel. */
    mapsUrl: string
    whatsappChannel: string
    supportEmail: string
  }
  social: SocialLink[]
  content: {
    aboutSince: number | null
    /** Frase corta arriba del título de la portada. Vacío = no se muestra. */
    heroKicker: string
    aboutIntro: string
    aboutHighlights: { title: string; text: string }[]
    financingIntro: string
    financingDisclaimer: string
    financingVisit: string
    tradeInTitle: string
    tradeInNote: string
    footerNote: string
    contactNote: string
    /** Marcas que se muestran en la portada (logos en /public/images/marcas-bn). */
    featuredBrands: string[]
    banks: string[]
    faq: FaqItem[]
    /** Solo reseñas reales. Vacío: la sección no se muestra. */
    reviews: Review[]
  }
  apps: {
    mobileName: string
    tvName: string
    totemWelcome: string
    clubName: string
    androidPackage: string
  }
  /** Datos públicos de servicios externos. Las claves secretas van en variables de entorno (.env). */
  integrations: SiteIntegrations
  features: SiteFeatures
}
