// Tótem de bienvenida: motivos de visita y formas de identificarse.
// Módulo plano (sin imports de servidor): lo usan el modelo, la mutación pública, la pantalla
// táctil (/totem) y el panel. Cada opción se activa o desactiva desde Panel → Tótem.

export type TotemReasonKey =
  | 'buy-new' | 'buy-used' | 'sell-used' | 'plan-canje' | 'trade-new'
  | 'financing' | 'pickup' | 'appointment' | 'paperwork' | 'other'

export type TotemReason = {
  key: TotemReasonKey
  /** Letra por defecto del código de turno (estilo banco: A007). Se cambia desde el panel. */
  letter: string
  /** Campo de TotemConfig que la activa. */
  field: string
  label: string
  hint: string
  /** Si se pregunta qué auto trae (cuando la configuración lo pide). */
  asksVehicle: boolean
  defaultOn: boolean
}

export const TOTEM_REASONS: TotemReason[] = [
  { key: 'buy-new', letter: 'A', field: 'reasonBuyNew', label: 'Comprar un 0\u00a0km', hint: 'Quiero un auto nuevo', asksVehicle: false, defaultOn: true },
  { key: 'buy-used', letter: 'B', field: 'reasonBuyUsed', label: 'Comprar un usado', hint: 'Busco un usado seleccionado', asksVehicle: false, defaultOn: true },
  { key: 'sell-used', letter: 'C', field: 'reasonSellUsed', label: 'Vender mi auto', hint: 'Quiero que me coticen mi usado', asksVehicle: true, defaultOn: true },
  { key: 'plan-canje', letter: 'D', field: 'reasonPlanCanje', label: 'Plan canje', hint: 'Entrego mi usado y me llevo un 0\u00a0km', asksVehicle: true, defaultOn: true },
  { key: 'trade-new', letter: 'E', field: 'reasonTradeNew', label: 'Entregar mi 0\u00a0km', hint: 'Mi 0\u00a0km como parte de pago', asksVehicle: true, defaultOn: false },
  { key: 'financing', letter: 'F', field: 'reasonFinancing', label: 'Financiación', hint: 'Créditos, cuotas y bancos', asksVehicle: false, defaultOn: true },
  { key: 'pickup', letter: 'G', field: 'reasonPickup', label: 'Retirar mi unidad', hint: 'Entrega de una compra', asksVehicle: false, defaultOn: true },
  { key: 'appointment', letter: 'H', field: 'reasonAppointment', label: 'Tengo una cita', hint: 'Vengo con turno asignado', asksVehicle: false, defaultOn: true },
  { key: 'paperwork', letter: 'J', field: 'reasonPaperwork', label: 'Gestoría y papeles', hint: 'Transferencias y documentación', asksVehicle: false, defaultOn: false },
  { key: 'other', letter: 'K', field: 'reasonOther', label: 'Otro motivo', hint: 'Consulta general', asksVehicle: false, defaultOn: true },
]

export const TOTEM_REASON_LABELS: Record<string, string> = Object.fromEntries(TOTEM_REASONS.map((r) => [r.key, r.label]))

export type TotemIdKey = 'dni' | 'phone' | 'anonymous'

export const TOTEM_ID_OPTIONS: { key: TotemIdKey; field: string; label: string; hint: string }[] = [
  { key: 'dni', field: 'allowDni', label: 'Con mi DNI', hint: 'Te reconocemos si ya viniste' },
  { key: 'phone', field: 'allowPhone', label: 'Con mi celular', hint: 'Te podemos escribir por WhatsApp' },
  { key: 'anonymous', field: 'allowAnonymous', label: 'Sin datos', hint: 'Solo aviso que llegué' },
]

export const TOTEM_ID_LABELS: Record<string, string> = { dni: 'DNI', phone: 'Celular', anonymous: 'Sin datos' }

export const TOTEM_STATUS_LABELS: Record<string, string> = {
  waiting: 'Esperando',
  attending: 'En atención',
  done: 'Atendido',
  left: 'Se fue sin atención',
}

/** Configuración tal como la ve la pantalla táctil. */
export type PublicTotemConfig = {
  active: boolean
  welcomeTitle: string
  welcomeSubtitle: string
  thankYouMessage: string
  askName: boolean
  askVehicle: boolean
  showTurnNumber: boolean
  idleSeconds: number
  ticketType: TotemTicketType
  idOptions: TotemIdKey[]
  reasons: TotemReasonKey[]
}

export const TOTEM_DEFAULTS = {
  active: true,
  welcomeTitle: 'Bienvenido a Elvis Automotores',
  welcomeSubtitle: 'Tocá la pantalla para avisarnos que llegaste',
  thankYouMessage: 'En breve un asesor te atiende. ¡Gracias por venir!',
  askName: true,
  askVehicle: true,
  showTurnNumber: true,
  idleSeconds: 45,
  ticketType: 'alphanumeric' as TotemTicketType,
  ticketFormat: 'reason-letter' as TotemTicketFormat,
  ticketDigits: 3,
  allowDni: true,
  allowPhone: true,
  allowAnonymous: true,
}

/** Convierte el registro de TotemConfig (o null si todavía no se guardó) en la vista pública. */
export function toPublicTotemConfig(row: Record<string, any> | null | undefined): PublicTotemConfig {
  const pick = (field: string, fallback: any) => (row && row[field] !== undefined && row[field] !== null && row[field] !== '' ? row[field] : fallback)
  const idle = Number(pick('idleSeconds', TOTEM_DEFAULTS.idleSeconds))
  return {
    active: Boolean(pick('active', TOTEM_DEFAULTS.active)),
    welcomeTitle: String(pick('welcomeTitle', TOTEM_DEFAULTS.welcomeTitle)),
    welcomeSubtitle: String(pick('welcomeSubtitle', TOTEM_DEFAULTS.welcomeSubtitle)),
    thankYouMessage: String(pick('thankYouMessage', TOTEM_DEFAULTS.thankYouMessage)),
    askName: Boolean(pick('askName', TOTEM_DEFAULTS.askName)),
    askVehicle: Boolean(pick('askVehicle', TOTEM_DEFAULTS.askVehicle)),
    showTurnNumber: Boolean(pick('showTurnNumber', TOTEM_DEFAULTS.showTurnNumber)),
    ticketType: pick('ticketType', TOTEM_DEFAULTS.ticketType) === 'number' ? 'number' : 'alphanumeric',
    idleSeconds: Number.isFinite(idle) ? Math.min(300, Math.max(15, idle)) : TOTEM_DEFAULTS.idleSeconds,
    idOptions: TOTEM_ID_OPTIONS.filter((o) => Boolean(pick(o.field, (TOTEM_DEFAULTS as any)[o.field]))).map((o) => o.key),
    reasons: TOTEM_REASONS.filter((r) => Boolean(pick(r.field, r.defaultOn))).map((r) => r.key),
  }
}

/** DNI argentino: 7 u 8 números. */
export function cleanDni(value: unknown) {
  const digits = String(value ?? '').replace(/\D/g, '')
  return digits.length >= 7 && digits.length <= 8 ? digits : ''
}

/** Celular argentino sin 0 ni 15: 10 números (ej. 11 2345 6789). */
export function cleanCellphone(value: unknown) {
  let digits = String(value ?? '').replace(/\D/g, '')
  if (digits.startsWith('549')) digits = digits.slice(3)
  else if (digits.startsWith('54')) digits = digits.slice(2)
  if (digits.startsWith('0')) digits = digits.slice(1)
  return digits.length === 10 ? digits : ''
}

// ── Código de turno ─────────────────────────────────────────────────────────────────────────
// "Solo número": 001, 002… (una sola fila para todos).
// "Letra y número", formato "letra según el motivo": A001, A002, B001… (cada letra lleva su propio orden).
// "Letra y número", formato "código aleatorio": KXP-47 (no se puede adivinar ni saber cuánta gente vino).
// Todas las numeraciones vuelven a empezar cada día.

export type TotemTicketType = 'number' | 'alphanumeric'
export type TotemTicketFormat = 'reason-letter' | 'random'

export const TOTEM_TICKET_TYPES: { value: TotemTicketType; label: string; hint: string }[] = [
  { value: 'number', label: 'Solo número', hint: 'Ej.: 007. Una sola fila para todos los motivos.' },
  { value: 'alphanumeric', label: 'Letra y número', hint: 'Como en los bancos. No se ve cuánta gente vino en el día.' },
]

export const TOTEM_TICKET_FORMATS: { value: TotemTicketFormat; label: string; hint: string }[] = [
  { value: 'reason-letter', label: 'Letra según el motivo + número', hint: 'Ej.: A007 = Comprar un 0 km, turno 7. Cada letra lleva su propio orden.' },
  { value: 'random', label: 'Código aleatorio', hint: 'Ej.: KXP-47. El más seguro: no sigue ningún orden y no se puede adivinar.' },
]

/** Letras sin las que se confunden con números (I, O, Q). */
export const TOTEM_TICKET_ALPHABET = 'ABCDEFGHJKLMNPRSTUVWXYZ'

export function cleanTicketDigits(value: unknown) {
  const n = Math.round(Number(value))
  return Number.isFinite(n) ? Math.min(4, Math.max(2, n)) : TOTEM_DEFAULTS.ticketDigits
}

/** Letra de cada motivo: la guardada en el panel o la que trae por defecto. */
export function ticketLetters(saved: unknown): Record<TotemReasonKey, string> {
  const map = saved && typeof saved === 'object' && !Array.isArray(saved) ? (saved as Record<string, unknown>) : {}
  return Object.fromEntries(TOTEM_REASONS.map((r) => {
    const letter = String(map[r.key] ?? '').trim().toUpperCase()
    return [r.key, /^[A-Z]$/.test(letter) ? letter : r.letter]
  })) as Record<TotemReasonKey, string>
}

export function padTicket(n: number, digits: number) {
  return String(n).padStart(digits, '0')
}

/** Ejemplo para mostrar en el panel. */
export function ticketExample(type: TotemTicketType, format: TotemTicketFormat, digits: number, letter = 'A') {
  if (type === 'number') return padTicket(7, digits)
  if (format === 'random') return 'KXP-47'
  return `${letter}${padTicket(7, digits)}`
}

/** Código aleatorio estilo KXP-47 (3 letras, guion, 2 números del 2 al 9). */
export function randomTicketCode(random: () => number = Math.random) {
  const letters = Array.from({ length: 3 }, () => TOTEM_TICKET_ALPHABET[Math.floor(random() * TOTEM_TICKET_ALPHABET.length)]).join('')
  const numbers = Array.from({ length: 2 }, () => String(2 + Math.floor(random() * 8))).join('')
  return `${letters}-${numbers}`
}
