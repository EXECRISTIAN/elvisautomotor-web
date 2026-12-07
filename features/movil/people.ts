import type { MCustomer, MLead } from './types'

/** Una persona en la app: un cliente con sus consultas, o una consulta todavía sin cliente (recién creada). */
export type Person = {
  key: string
  customer: MCustomer | null
  leads: MLead[]
  name: string
  phone: string
  email: string
  activity: string
  mine: boolean
  openLeads: number
}

export const CLOSED = ['closed-won', 'closed-lost']

/** Igual que LEAD_TRANSITIONS del sistema (features/keystone/mutations/operatorWorkflows.ts). */
export const LEAD_TRANSITIONS: Record<string, string[]> = {
  new: ['contacted', 'test-drive-scheduled', 'closed-lost'],
  contacted: ['test-drive-scheduled', 'negotiating', 'closed-won', 'closed-lost'],
  'test-drive-scheduled': ['contacted', 'negotiating', 'closed-won', 'closed-lost'],
  negotiating: ['closed-won', 'closed-lost'],
  'closed-won': [],
  'closed-lost': [],
}

export const LOST_REASONS = [
  { value: 'purchased-elsewhere', label: 'Compró en otro lado' },
  { value: 'price', label: 'Precio' },
  { value: 'financing', label: 'Financiación' },
  { value: 'vehicle-unavailable', label: 'El auto no está disponible' },
  { value: 'no-response', label: 'No responde' },
  { value: 'timing', label: 'No es el momento' },
  { value: 'other', label: 'Otro' },
]

export const INTERACTION_TYPES = [
  { value: 'phone', label: 'Llamada' },
  { value: 'sms', label: 'WhatsApp / mensaje' },
  { value: 'visit', label: 'Visita a la agencia' },
  { value: 'email', label: 'Email' },
  { value: 'test-drive', label: 'Prueba de manejo' },
  { value: 'video', label: 'Videollamada' },
]

export const OUTCOMES = [
  { value: '', label: 'Sin indicar' },
  { value: 'positive', label: 'Bien' },
  { value: 'neutral', label: 'Normal' },
  { value: 'negative', label: 'Mal' },
  { value: 'no-answer', label: 'No atendió' },
  { value: 'voicemail', label: 'Dejé mensaje' },
]

export const label = (list: ReadonlyArray<{ value: string; label: string }>, value: string | null | undefined) =>
  list.find((o) => o.value === value)?.label || value || ''

export const fullName = (first?: string | null, last?: string | null) => [first, last].filter(Boolean).join(' ').trim() || 'Sin nombre'

/** Sin tildes ni mayúsculas, para buscar. */
export const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function buildPeople(customers: MCustomer[], leads: MLead[], viewerId: string | null): Person[] {
  const byCustomer = new Map<string, MLead[]>()
  const loose: MLead[] = []
  const customerIds = new Set(customers.map((c) => c.id))
  for (const lead of leads) {
    if (lead.customerId && customerIds.has(lead.customerId)) {
      const list = byCustomer.get(lead.customerId) || []
      list.push(lead)
      byCustomer.set(lead.customerId, list)
    } else loose.push(lead)
  }
  const make = (key: string, customer: MCustomer | null, list: MLead[]): Person => {
    const sorted = [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    const first = sorted[0]
    const dates = [customer?.updatedAt || '', ...sorted.map((l) => l.lastContact || l.updatedAt)]
    return {
      key,
      customer,
      leads: sorted,
      name: customer ? fullName(customer.firstName, customer.lastName) : fullName(first?.firstName, first?.lastName),
      phone: customer?.primaryPhone || sorted.find((l) => l.phone)?.phone || '',
      email: customer?.primaryEmail || sorted.find((l) => l.email)?.email || '',
      activity: dates.sort().pop() || '',
      mine: Boolean(viewerId && sorted.some((l) => l.assignedTo?.id === viewerId)),
      openLeads: sorted.filter((l) => !CLOSED.includes(l.status)).length,
    }
  }
  return [
    ...customers.map((c) => make(`c:${c.id}`, c, byCustomer.get(c.id) || [])),
    ...loose.map((l) => make(`l:${l.id}`, null, [l])),
  ].sort((a, b) => b.activity.localeCompare(a.activity))
}

/** Número para llamar o WhatsApp. Argentina: agrega 54 9 si falta. */
export function phoneLinks(raw: string) {
  const digits = raw.replace(/\D/g, '')
  if (digits.length < 6) return null
  let intl = digits.replace(/^00/, '')
  if (!intl.startsWith('54')) {
    intl = intl.replace(/^0/, '')
    // Celular escrito "característica + 15 + número" (12 dígitos): el 15 no va en el formato internacional.
    if (intl.length === 12) {
      const at = [2, 3, 4].find((i) => intl.slice(i, i + 2) === '15')
      if (at) intl = intl.slice(0, at) + intl.slice(at + 2)
    }
    intl = `549${intl}`
  } else if (!intl.startsWith('549')) {
    intl = `549${intl.slice(2)}`
  }
  return { tel: `tel:${raw.trim().startsWith('+') ? '+' : ''}${digits}`, whatsapp: `https://wa.me/${intl}` }
}

const TZ = 'America/Argentina/Buenos_Aires'

export function when(value: string | null | undefined) {
  if (!value) return ''
  const d = new Date(value)
  const days = Math.round((startOfDay(d) - startOfDay(new Date())) / 86_400_000)
  const hour = d.toLocaleTimeString('es-AR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
  if (days === 0) return `hoy ${hour}`
  if (days === -1) return `ayer ${hour}`
  if (days === 1) return `mañana ${hour}`
  return d.toLocaleDateString('es-AR', { timeZone: TZ, day: 'numeric', month: 'short', ...(Math.abs(days) > 300 ? { year: 'numeric' } : {}) })
}

function startOfDay(d: Date) {
  const key = d.toLocaleDateString('en-CA', { timeZone: TZ })
  return Date.parse(`${key}T00:00:00Z`)
}

export function dayBucket(value: string) {
  const days = Math.round((startOfDay(new Date(value)) - startOfDay(new Date())) / 86_400_000)
  return days < 0 ? 'overdue' : days === 0 ? 'today' : 'upcoming'
}

/** "2026-12-03T14:30" (hora de Argentina) → ISO. */
export function fromLocalInput(value: string) {
  if (!value) return undefined
  const d = new Date(`${value}:00-03:00`)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}

export function toLocalInput(date: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map((p) => [p.type, p.value]))
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}
