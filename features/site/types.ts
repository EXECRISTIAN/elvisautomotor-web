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
  }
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
  features: SiteFeatures
}
