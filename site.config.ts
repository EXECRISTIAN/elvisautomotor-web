// ============================================================================
//  CONFIGURACIÓN DEL SITIO — el único archivo que se edita para cada proyecto.
// ============================================================================
//  Marca, dominio, colores, imágenes, textos y qué módulos están encendidos.
//  Los datos operativos (teléfono, dirección, horarios, WhatsApp, moneda) se
//  cargan desde el panel: Configuración. Ver docs/SITIO.md.
//
//  Los módulos también se pueden prender/apagar sin tocar este archivo con la
//  variable de entorno SITE_FEATURES (se lee al compilar), por ejemplo:
//    SITE_FEATURES="-apps.club,-apps.tv,+platform.parts"
//    SITE_FEATURES="-storefront.*"      (apaga todo un grupo)
// ============================================================================

import type { SiteConfig } from './features/site/types'

const siteConfig: SiteConfig = {
  id: 'sitio',

  brand: {
    name: 'Mi Concesionaria',
    legalName: 'Mi Concesionaria S.A.',
    tagline: 'Autos usados y 0 km',
    description: 'Concesionaria de vehículos usados y 0 km. Financiación y toma de usados.',
    logo: {
      image: '', // ej. '/site/logo.svg'
      mark: '', // ej. '/site/isotipo.svg'
    },
    favicon: '/favicon.svg',
  },

  domain: {
    url: 'https://www.example.com',
  },

  locale: {
    lang: 'es-AR',
    currency: 'ARS',
    timezone: 'America/Argentina/Buenos_Aires',
  },

  theme: {
    preset: 'noche', // 'noche' (negro + dorado) · 'grafito' (gris + azul) · 'claro' (fondo blanco)
    overrides: {}, // ej. { '--sf-accent': '#e53935', '--sf-accent-fill': '#e53935' }
    font: 'Montserrat',
  },

  images: {
    hero: '/site/hero.svg',
    heroMobile: '/site/hero.svg',
    share: '/site/share.svg',
    about: '/site/hero.svg',
  },

  contact: {
    mapsUrl: '',
    whatsappChannel: '',
    supportEmail: '',
  },

  social: [
    // { label: 'Instagram', href: 'https://www.instagram.com/usuario' },
    // { label: 'Facebook', href: 'https://www.facebook.com/usuario' },
    // { label: 'TikTok', href: 'https://www.tiktok.com/@usuario' },
  ],

  content: {
    aboutSince: null,
    aboutIntro:
      'Compramos y vendemos vehículos usados y 0 km con seguridad, honestidad y eficiencia. Te acompañamos en cada paso de la compra.',
    aboutHighlights: [
      { title: 'Respaldo', text: 'Cada vehículo se revisa y se entrega con la documentación en regla.' },
      { title: 'Financiación', text: 'Opciones de crédito según tu perfil, sujetas a aprobación.' },
      { title: 'Tu usado', text: 'Tomamos tu usado como parte de pago o te lo compramos.' },
    ],
    financingIntro:
      'Accede a tu próximo vehículo con financiación. Un asesor revisa tu consulta y te propone la mejor opción.',
    financingDisclaimer: 'Sujeto a calificación y aprobación crediticia.',
    financingVisit: 'La consulta de crédito es gratuita y sin compromiso.',
    tradeInTitle: 'Vende tu auto',
    tradeInNote: 'Puedes entregar tu usado como parte de pago. La tasación definitiva es presencial.',
    footerNote: '',
    contactNote: 'Días y horarios de referencia; pueden variar los feriados.',
    featuredBrands: [],
    banks: [],
    faq: [
      { q: '¿Puedo entregar mi usado como parte de pago?', a: 'Sí. Carga los datos y fotos de tu auto en "Vende tu auto" y te contactamos con una propuesta. La tasación final es presencial.' },
      { q: '¿Qué necesito para financiar?', a: 'DNI y comprobantes de ingresos. Cada entidad evalúa tu perfil; la aprobación está sujeta a calificación crediticia.' },
      { q: '¿Los precios incluyen gastos de transferencia?', a: 'Los precios publicados no incluyen gastos de transferencia ni patentamiento, salvo que se indique lo contrario.' },
    ],
    reviews: [],
  },

  apps: {
    mobileName: 'Clientes',
    tvName: 'Pantallas',
    totemWelcome: 'Bienvenido',
    clubName: 'El Club',
    androidPackage: 'com.plataforma',
  },

  // Servicios externos: solo datos públicos. Las claves secretas van en .env (ver .env.example).
  // Cada servicio funciona solo si su módulo está encendido (features.integrations) y tiene datos.
  integrations: {
    analytics: {
      ga4: '', // 'G-XXXXXXX'
      gtm: '', // 'GTM-XXXXXXX'
      metaPixel: '',
      clarity: '',
      plausibleDomain: '',
      umamiId: '',
      umamiSrc: '',
    },
    captcha: { provider: '', siteKey: '' }, // 'turnstile' | 'recaptcha' + CAPTCHA_SECRET_KEY en .env
    aiAssistant: {
      name: 'Asistente',
      greeting: '¡Hola! ¿En qué te puedo ayudar? Puedo contarte sobre los autos disponibles, financiación y horarios.',
      instructions: '',
    },
    chatWidget: { provider: '', id: '' }, // 'tawk' | 'crisp' | 'tidio'
    customHead: '',
  },

  features: {
    storefront: {
      inventory: true,
      offers: true,
      financing: true,
      precalificador: true,
      tradeIn: true,
      testDrive: true,
      service: true,
      compare: true,
      about: true,
      contact: true,
      account: true,
      terms: true,
      photoCredits: true,
      reviews: true,
      faq: true,
      whatsappButton: true,
      localPanel: true,
    },
    apps: {
      totem: true,
      tv: true,
      mobile: true,
      club: true,
    },
    platform: {
      overview: true,
      vehicles: true,
      deals: true,
      analytics: true,
      crm: true,
      testDrives: true,
      tradeIns: true,
      progressiveOffers: true,
      customers: true,
      finance: true,
      banks: true,
      financingPlans: true,
      delivery: true,
      payments: true,
      accounting: true,
      service: true,
      parts: true,
      users: true,
      organization: true,
      catalog: true,
      reports: true,
      integrations: true,
      apiKeys: true,
    },
    integrations: {
      ai: true,
      publicApi: true,
      onlinePayments: true,
      // Los siguientes se activan solo si además tienen sus datos cargados (abajo o en .env).
      analytics: true,
      cookieConsent: true,
      captcha: true,
      // Apagado por defecto: cada consulta del público gasta créditos de la IA configurada.
      aiAssistant: false,
      chatWidget: true,
      customScripts: true,
      healthCheck: true,
    },
  },
}

export default siteConfig
