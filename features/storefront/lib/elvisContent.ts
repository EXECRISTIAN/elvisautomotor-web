// Contenido institucional de Elvis Automotores (información pública del negocio).
// Los datos de contacto operativos (teléfono, email, dirección, horarios, WhatsApp) se cargan
// en el panel: Store Settings. Aquí quedan los textos y enlaces que todavía no tienen campo propio.

export const ELVIS_ABOUT = {
  since: 2009,
  intro:
    'Somos una empresa de compra y venta de autos que desde el año 2009 trabajamos en satisfacer al cliente en seguridad, honestidad y eficiencia en la compra y venta de automotores usados y 0 km.',
  credit:
    'Nuestra especialidad es la venta a crédito, con posibilidad de acceder a tu próximo vehículo con financiación de hasta el 100% y entrega inmediata: el vehículo lo pagas mientras lo usas.',
  creditDisclaimer: 'Sujeto a calificación y aprobación crediticia.',
  creditVisit:
    'La consulta de tu crédito la puedes hacer de manera presencial, personalizada, inmediata y totalmente gratuita en nuestro salón comercial.',
  buying:
    'También nos especializamos en la compra de vehículos usados, resolviendo todo para que cobres el dinero y lo uses en lo que quieras o necesites, de manera ágil, segura e inmediata.',
  attention:
    'Atendemos de lunes a viernes de 9 a 13 h al público, sin cita y por orden de llegada.',
  hoursNote: 'Días y horarios de referencia; pueden variar los feriados.',
}

/** Marcas 0 km que comercializa Elvis (según su atención por WhatsApp). */
export const ELVIS_ZERO_KM_BRANDS = ['Peugeot', 'Citroën', 'Volkswagen', 'Renault', 'Fiat', 'Toyota', 'Chevrolet', 'Jetour', 'Baic', 'Chery']

// Logos en blanco (fondo negro). Fuente: Simple Icons y car-logos-dataset.
export const BRAND_LOGOS: Record<string, string | undefined> = {
  Peugeot: '/images/marcas-bn/peugeot.svg', 'Citroën': '/images/marcas-bn/citroen.svg', Volkswagen: '/images/marcas-bn/volkswagen.svg',
  Renault: '/images/marcas-bn/renault.svg', Fiat: '/images/marcas-bn/fiat.svg', Toyota: '/images/marcas-bn/toyota.svg',
  Chevrolet: '/images/marcas-bn/chevrolet.svg', Jetour: '/images/marcas-bn/jetour.png', Baic: '/images/marcas-bn/baic-icono.png', Chery: '/images/marcas-bn/chery-icono.png',
}

/** Entidades con las que trabaja Elvis. Las tasas y condiciones se cargan en el panel (Bancos / Planes). */
export const ELVIS_BANKS = ['Banco Nación', 'Banco Provincia']

export const ELVIS_INFO = {
  planCanje:
    'Plan Canje: entregas tu usado como parte de pago de tu próximo vehículo. La tasación definitiva es presencial, en nuestro salón.',
  credit: 'Trabajamos con Banco Nación y Banco Provincia; la evaluación es presencial.',
  afternoon: 'Por la tarde, solo con cita (sin excepción), asignada por un vendedor después de precalificar la consulta.',
  noTransfers: 'No tomamos reservas por transferencia.',
  demand:
    'Recibimos muchas consultas por día: la respuesta online puede demorar. Para atención inmediata, acércate de lunes a viernes de 9 a 13 h.',
  contactPreference: 'La forma más rápida de consultar es por WhatsApp o visitándonos en el salón.',
}

export const ELVIS_LINKS = {
  maps: 'https://maps.app.goo.gl/cZhhLDihrwuf5AXj6',
  whatsappChannel: 'https://www.whatsapp.com/channel/0029Vb4dd6mJf05iG5NVIA3F',
  social: [
    { label: 'Instagram', href: 'https://www.instagram.com/elvisautomotores' },
    { label: 'Facebook', href: 'https://www.facebook.com/elvisautomotores' },
    { label: 'TikTok', href: 'https://www.tiktok.com/@elvisautomotores' },
    { label: 'TikTok Elvis Viaja', href: 'https://www.tiktok.com/@elvisviaja' },
    { label: 'YouTube Elvis Viaja', href: 'https://www.youtube.com/@elvisviaja' },
    { label: 'Spotify Elvis Viaja', href: 'https://open.spotify.com/show/76FPAKqGzjaaKrNM2L7CNQ' },
    { label: 'Instagram Elvis Viaja', href: 'https://www.instagram.com/elvisviaja' },
    { label: 'Facebook Elvis Viaja', href: 'https://www.facebook.com/elvisviaja1' },
    { label: 'X (Twitter)', href: 'https://x.com/autoselvis' },
  ],
}
