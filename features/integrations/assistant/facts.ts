// Datos públicos que el asistente puede usar: negocio, páginas encendidas y autos publicados.
// Cada parte es opcional: si una falla, el asistente responde con lo demás.
import { isPathEnabled, site } from '@/features/site'
import type { AssistantFacts } from './rules'

const PAGES = [
  { path: '/inventory', label: 'Autos disponibles' },
  { path: '/ofertas', label: 'Ofertas' },
  { path: '/financing', label: 'Financiación' },
  { path: '/precalificador', label: 'Precalificación de crédito' },
  { path: '/trade-in', label: site.content.tradeInTitle },
  { path: '/test-drive', label: 'Prueba de manejo' },
  { path: '/service', label: 'Taller y turnos' },
  { path: '/contact', label: 'Contacto' },
]

export async function loadAssistantFacts(): Promise<AssistantFacts> {
  const facts: AssistantFacts = {
    siteName: site.brand.name,
    description: site.brand.description,
    assistantName: site.integrations.aiAssistant.name || 'Asistente',
    instructions: site.integrations.aiAssistant.instructions.trim(),
    pages: PAGES.filter((page) => isPathEnabled(page.path)),
  }
  try {
    const { loadStorefrontBusiness } = await import('@/features/storefront/lib/data/storefront-business')
    const settings = await loadStorefrontBusiness()
    if (settings.status === 'ready') {
      const b = settings.business
      facts.business = {
        phone: b.phoneDisplay,
        whatsapp: b.whatsappNumber,
        email: b.salesEmail,
        address: [b.addressLine1, b.addressLine2].filter(Boolean).join(', '),
        hours: [b.hoursMonFri && `Lunes a viernes: ${b.hoursMonFri}`, b.hoursSaturday && `Sábados: ${b.hoursSaturday}`, b.hoursSunday && `Domingos: ${b.hoursSunday}`].filter(Boolean) as string[],
        currency: b.currencyCode,
      }
    }
  } catch {}
  if (isPathEnabled('/inventory')) {
    try {
      const { loadInitialInventory } = await import('@/features/storefront/lib/data/inventory-initial')
      const inventory = await loadInitialInventory('')
      if (inventory) {
        facts.totalVehicles = inventory.totalCount
        facts.vehicles = inventory.items.map((v) => ({
          line: [v.year, v.make, v.model, v.trim, v.mileage ? `${v.mileage} km` : '0 km', v.price ? `$${v.price}` : 'precio a consultar', `/inventory/${v.id}`].filter(Boolean).join(' · '),
        }))
      }
    } catch {}
  }
  return facts
}
