import { Building2, Package, CircleCheck } from 'lucide-react'
import seedData from '../lib/seed.json'

export type TemplateKey = 'full' | 'minimal' | 'custom'

export const SECTION_TYPES = [
  'dealership',
  'vehicleMakes',
  'vehicleModels',
  'vehicles',
  'services',
  'parts',
  'financeProducts',
  'leadRoutingRules',
  'accountingMappings',
  'paymentProviders',
  'staff',
] as const

export type SectionType = (typeof SECTION_TYPES)[number]

// One display label per seed record; the same label tracks its progress.
export function seedItemLabel(type: SectionType, item: any): string {
  switch (type) {
    case 'dealership':
      return item?.name || 'Dealership'
    case 'vehicleModels':
      return `${item.make || ''} ${item.name || ''}`.trim() || 'Model'
    case 'vehicles':
      return `${item.year || ''} ${item.make || ''} ${item.model || item.vin || ''}`.trim() || 'Vehicle'
    case 'parts':
      return item.description || item.partNumber || 'Part'
    case 'accountingMappings':
      return `${item.sourceType || ''} / ${item.sourceCode || ''}`
    case 'staff':
      return item.role || 'Role'
    default:
      return item.name || 'Record'
  }
}

type DisplayNames = Record<SectionType, string[]>

function labels(type: SectionType, filter: (item: any) => boolean = () => true): string[] {
  if (type === 'dealership') return [seedItemLabel('dealership', seedData.dealership)]
  return ((seedData as any)[type] as any[]).filter(filter).map(item => seedItemLabel(type, item))
}

const basicMakes = ['Toyota', 'Honda', 'Peugeot']
const basicVehicleModels = ['Camry', 'CR-V', '208']

const fullDisplayNames = Object.fromEntries(SECTION_TYPES.map(type => [type, labels(type)])) as DisplayNames

const basicDisplayNames: DisplayNames = {
  dealership: labels('dealership'),
  vehicleMakes: labels('vehicleMakes', item => basicMakes.includes(item.name)),
  vehicleModels: labels('vehicleModels', item => basicVehicleModels.includes(item.name)),
  vehicles: labels('vehicles', item => basicVehicleModels.includes(item.model)),
  services: labels('services', item => ['Cambio de aceite sintético', 'Rotación y balanceo', 'Revisión general'].includes(item.name)),
  parts: labels('parts', item => ['FA-001', 'FA-002', 'AC-0W20-4L'].includes(item.partNumber)),
  financeProducts: labels('financeProducts', item => ['GAR-EXT-36', 'SEG-SALDO'].includes(item.code)),
  leadRoutingRules: labels('leadRoutingRules', item => ['website', 'phone'].includes(item.source)),
  accountingMappings: labels('accountingMappings'),
  paymentProviders: labels('paymentProviders', item => item.code === 'pp_system_default'),
  staff: labels('staff', item => ['sales-manager', 'sales-associate', 'service-manager'].includes(item.code)),
}

export interface DealershipTemplate {
  name: string
  description: string
  icon: React.ReactNode
  displayNames: DisplayNames
}

export const DEALERSHIP_TEMPLATES: Record<TemplateKey, DealershipTemplate> = {
  full: {
    name: 'Configuración completa',
    description: 'Datos del negocio, inventario completo, taller, repuestos, financiación, contabilidad y roles del personal.',
    icon: <Building2 className="h-5 w-5" />,
    displayNames: fullDisplayNames,
  },
  minimal: {
    name: 'Configuración básica',
    description: 'Algunos vehículos, servicios y roles del personal para empezar.',
    icon: <Package className="h-5 w-5" />,
    displayNames: basicDisplayNames,
  },
  custom: {
    name: 'Configuración a medida',
    description: 'Usa tu propia configuración en JSON.',
    icon: <CircleCheck className="h-5 w-5" />,
    displayNames: basicDisplayNames,
  },
}

export interface SectionDefinition {
  id: number
  type: SectionType
  label: string
  getItemsFn: (template: TemplateKey) => string[]
}

const SECTION_LABELS: Record<SectionType, string> = {
  dealership: 'Datos del negocio',
  vehicleMakes: 'Marcas',
  vehicleModels: 'Modelos',
  vehicles: 'Inventario',
  services: 'Servicios de taller',
  parts: 'Repuestos',
  financeProducts: 'Productos financieros',
  leadRoutingRules: 'Asignación de consultas',
  accountingMappings: 'Cuentas contables',
  paymentProviders: 'Medios de pago',
  staff: 'Roles del personal',
}

export const SECTION_DEFINITIONS: SectionDefinition[] = SECTION_TYPES.map((type, index) => ({
  id: index + 1,
  type,
  label: SECTION_LABELS[type],
  getItemsFn: template => DEALERSHIP_TEMPLATES[template].displayNames[type],
}))
