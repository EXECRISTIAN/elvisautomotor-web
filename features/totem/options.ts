// Tótem de bienvenida: motivos de visita y formas de identificarse.
// Módulo plano (sin imports de servidor): lo usan el modelo, la mutación pública, la pantalla
// táctil (/totem) y el panel. Cada opción se activa o desactiva desde Panel → Tótem.

export type TotemReasonKey =
  | 'buy-new' | 'buy-used' | 'sell-used' | 'plan-canje' | 'trade-new'
  | 'financing' | 'pickup' | 'appointment' | 'paperwork' | 'other'

export type TotemReason = {
  key: TotemReasonKey
  /** Campo de TotemConfig que la activa. */
  field: string
  label: string
  hint: string
  /** Si se pregunta qué auto trae (cuando la configuración lo pide). */
  asksVehicle: boolean
  defaultOn: boolean
}

export const TOTEM_REASONS: TotemReason[] = [
  { key: 'buy-new', field: 'reasonBuyNew', label: 'Comprar un 0\u00a0km', hint: 'Quiero un auto nuevo', asksVehicle: false, defaultOn: true },
  { key: 'buy-used', field: 'reasonBuyUsed', label: 'Comprar un usado', hint: 'Busco un usado seleccionado', asksVehicle: false, defaultOn: true },
  { key: 'sell-used', field: 'reasonSellUsed', label: 'Vender mi auto', hint: 'Quiero que me coticen mi usado', asksVehicle: true, defaultOn: true },
  { key: 'plan-canje', field: 'reasonPlanCanje', label: 'Plan canje', hint: 'Entrego mi usado y me llevo un 0\u00a0km', asksVehicle: true, defaultOn: true },
  { key: 'trade-new', field: 'reasonTradeNew', label: 'Entregar mi 0\u00a0km', hint: 'Mi 0\u00a0km como parte de pago', asksVehicle: true, defaultOn: false },
  { key: 'financing', field: 'reasonFinancing', label: 'Financiación', hint: 'Créditos, cuotas y bancos', asksVehicle: false, defaultOn: true },
  { key: 'pickup', field: 'reasonPickup', label: 'Retirar mi unidad', hint: 'Entrega de una compra', asksVehicle: false, defaultOn: true },
  { key: 'appointment', field: 'reasonAppointment', label: 'Tengo una cita', hint: 'Vengo con turno asignado', asksVehicle: false, defaultOn: true },
  { key: 'paperwork', field: 'reasonPaperwork', label: 'Gestoría y papeles', hint: 'Transferencias y documentación', asksVehicle: false, defaultOn: false },
  { key: 'other', field: 'reasonOther', label: 'Otro motivo', hint: 'Consulta general', asksVehicle: false, defaultOn: true },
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
