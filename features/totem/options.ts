import { DEFAULT_SCREEN_TEMPLATE, DEFAULT_VOICE_TEMPLATE } from './announce'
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
  /** Registro completo: pide DNI, celular, nombre y apellido, motivo y auto, uno después del otro (todo obligatorio salvo el auto). */
  fullRegistration?: boolean
  /** Paso aparte para el apellido, después del nombre (en el registro completo es obligatorio). */
  askSurname?: boolean
  /** Después del DNI pide también el celular. 'optional': con el botón "Prefiero no decirlo"; 'required': obligatorio. */
  thenPhone?: 'off' | 'optional' | 'required'
  /** Después del celular pide también el DNI (igual que thenPhone). */
  thenDni?: 'off' | 'optional' | 'required'
  /** Textos propios de cada forma de registrarse (botón y descripción). Si falta, se usa el de fábrica. */
  idTexts?: Partial<Record<TotemIdKey, { label?: string; hint?: string }>>
  /** La forma "sin DNI ni celular" pide siempre el nombre (se identifica con el nombre). */
  anonymousAsksName?: boolean
  /** Botón "Prefiero no decirlo" en el nombre y en el apellido (por defecto, sí). */
  nameSkip?: boolean
  surnameSkip?: boolean
  showTurnNumber: boolean
  idleSeconds: number
  ticketType: TotemTicketType
  idOptions: TotemIdKey[]
  reasons: TotemReasonKey[]
}

export const TOTEM_DEFAULTS = {
  active: true,
  welcomeTitle: 'Bienvenido a Elvis Automotores',
  /** Vacío: la bienvenida muestra solo el título y el botón (con la mano animada). */
  welcomeSubtitle: '',
  thankYouMessage: 'En breve un asesor te atiende. ¡Gracias por venir!',
  askName: true,
  askVehicle: true,
  showTurnNumber: true,
  createLead: true,
  boardActive: true,
  boardShowNames: false,
  boardShowAdvisor: true,
  boardSound: true,
  boardRecentMinutes: 20,
  boardTitle: 'Turnos',
  locationsEnabled: true,
  learnRoutes: true,
  showDirections: true,
  screenTemplate: DEFAULT_SCREEN_TEMPLATE,
  voiceTemplate: DEFAULT_VOICE_TEMPLATE,
  callSound: 'chime',
  callSoundUrl: '',
  callVolume: 80,
  callRepeat: 1,
  voiceMode: 'browser',
  voiceTextMode: 'template',
  voiceAiInstructions: '',
  ttsProvider: 'openai',
  ttsBaseURL: '',
  ttsModel: '',
  ttsVoice: '',
  ttsRegion: '',
  idleSeconds: 45,
  ticketType: 'alphanumeric' as TotemTicketType,
  ticketFormat: 'reason-letter' as TotemTicketFormat,
  ticketSeparator: 'auto' as TotemTicketSeparator,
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
    // El texto viejo de fábrica ya no se muestra: lo reemplaza la mano animada sobre el botón.
    welcomeSubtitle: ((v) => (v === 'Tocá la pantalla para avisarnos que llegaste' ? '' : v))(String(pick('welcomeSubtitle', TOTEM_DEFAULTS.welcomeSubtitle))),
    thankYouMessage: String(pick('thankYouMessage', TOTEM_DEFAULTS.thankYouMessage)),
    askName: Boolean(pick('askName', TOTEM_DEFAULTS.askName)),
    askVehicle: Boolean(pick('askVehicle', TOTEM_DEFAULTS.askVehicle)),
    showTurnNumber: Boolean(pick('showTurnNumber', TOTEM_DEFAULTS.showTurnNumber)),
    ticketType: pick('ticketType', TOTEM_DEFAULTS.ticketType) === 'number' ? 'number' : 'alphanumeric',
    idleSeconds: Number.isFinite(idle) ? Math.min(300, Math.max(15, idle)) : TOTEM_DEFAULTS.idleSeconds,
    idOptions: TOTEM_ID_OPTIONS.filter((o) => Boolean(pick(o.field, (TOTEM_DEFAULTS as any)[o.field]))).map((o) => o.key),
    reasons: TOTEM_REASONS.filter((r) => Boolean(pick(r.field, r.defaultOn))).map((r) => r.key),
    fullRegistration: pick('registration', 'quick') === 'full',
    askSurname: Boolean(pick('askSurname', false)),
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
// Se elige en Panel → Tótem → Opciones. Todas las numeraciones vuelven a empezar cada día.
// La lógica es pura (sin base de datos) para que el panel muestre exactamente lo que dará el tótem.

export type TotemTicketType = 'number' | 'alphanumeric'
export type TotemTicketFormat =
  | 'sequential' | 'random-number'
  | 'reason-letter' | 'reason-two-letters' | 'rotating-letter' | 'reason-letter-random' | 'random' | 'random-mixed'
export type TotemTicketSeparator = 'auto' | 'none' | 'dash' | 'space'

export const TOTEM_TICKET_TYPES: { value: TotemTicketType; label: string; hint: string }[] = [
  { value: 'number', label: 'Solo número', hint: 'Ej.: 007. Fácil de leer y de llamar en voz alta.' },
  { value: 'alphanumeric', label: 'Letra y número', hint: 'Como en los bancos. Puede indicar el motivo o ser imposible de adivinar.' },
]

export type TotemTicketFormatOption = {
  value: TotemTicketFormat
  type: TotemTicketType
  label: string
  hint: string
  /** Usa la cantidad de dígitos elegida. */
  usesDigits: boolean
  /** Qué letras por motivo se editan. */
  usesLetters?: 'one' | 'two'
  /** No sigue un orden: nadie puede saber cuántas personas vinieron ni adivinar el siguiente. */
  secure: boolean
}

export const TOTEM_TICKET_FORMATS: TotemTicketFormatOption[] = [
  { value: 'sequential', type: 'number', label: 'Correlativo', hint: '001, 002, 003… Una sola fila para todos los motivos.', usesDigits: true, secure: false },
  { value: 'random-number', type: 'number', label: 'Número aleatorio', hint: 'Ej.: 4827. No sigue un orden y no se puede adivinar el siguiente.', usesDigits: true, secure: true },
  { value: 'reason-letter', type: 'alphanumeric', label: 'Letra según el motivo', hint: 'A001, A002… B001. Cada letra lleva su propio orden.', usesDigits: true, usesLetters: 'one', secure: false },
  { value: 'reason-two-letters', type: 'alphanumeric', label: 'Dos letras según el motivo', hint: 'PC001 = Plan canje. El vendedor reconoce el motivo de un vistazo.', usesDigits: true, usesLetters: 'two', secure: false },
  { value: 'rotating-letter', type: 'alphanumeric', label: 'Letra rotativa', hint: 'A001…A999, después B001… Una sola fila; la letra avanza al llenarse el número.', usesDigits: true, secure: false },
  { value: 'reason-letter-random', type: 'alphanumeric', label: 'Letra del motivo + número aleatorio', hint: 'Ej.: A-583. Indica el motivo pero no cuánta gente vino.', usesDigits: true, usesLetters: 'one', secure: true },
  { value: 'random', type: 'alphanumeric', label: 'Código aleatorio', hint: 'Ej.: KXP-47 (3 letras y 2 números). El más difícil de adivinar.', usesDigits: false, secure: true },
  { value: 'random-mixed', type: 'alphanumeric', label: 'Código aleatorio corto', hint: 'Ej.: K7P4. Letras y números mezclados, 4 caracteres.', usesDigits: false, secure: true },
]

export const TOTEM_TICKET_SEPARATORS: { value: TotemTicketSeparator; label: string }[] = [
  { value: 'auto', label: 'Automático' },
  { value: 'none', label: 'Sin separador' },
  { value: 'dash', label: 'Guion' },
  { value: 'space', label: 'Espacio' },
]

/** Prefijo de dos letras por defecto para cada motivo. */
export const TOTEM_DEFAULT_PREFIXES: Record<TotemReasonKey, string> = {
  'buy-new': 'NK', 'buy-used': 'US', 'sell-used': 'VT', 'plan-canje': 'PC', 'trade-new': 'EN',
  financing: 'FN', pickup: 'RT', appointment: 'CT', paperwork: 'GS', other: 'OT',
}

/** Letras sin las que se confunden con números (I, O, Q). */
export const TOTEM_TICKET_ALPHABET = 'ABCDEFGHJKLMNPRSTUVWXYZ'
const SAFE_DIGITS = '23456789'

export function cleanTicketDigits(value: unknown) {
  const n = Math.round(Number(value))
  return Number.isFinite(n) ? Math.min(4, Math.max(2, n)) : TOTEM_DEFAULTS.ticketDigits
}

export function cleanTicketType(value: unknown): TotemTicketType {
  return value === 'number' ? 'number' : 'alphanumeric'
}

/** Formato válido para el tipo elegido (si no corresponde, el primero de ese tipo). */
export function cleanTicketFormat(type: TotemTicketType, value: unknown): TotemTicketFormat {
  const found = TOTEM_TICKET_FORMATS.find((f) => f.value === value && f.type === type)
  return found ? found.value : type === 'number' ? 'sequential' : 'reason-letter'
}

export function cleanTicketSeparator(value: unknown): TotemTicketSeparator {
  return TOTEM_TICKET_SEPARATORS.some((s) => s.value === value) ? (value as TotemTicketSeparator) : 'auto'
}

function cleanLetterMap(saved: unknown, size: 1 | 2, fallback: (r: TotemReason) => string) {
  const map = saved && typeof saved === 'object' && !Array.isArray(saved) ? (saved as Record<string, unknown>) : {}
  const pattern = size === 1 ? /^[A-Z]$/ : /^[A-Z]{2}$/
  return Object.fromEntries(TOTEM_REASONS.map((r) => {
    const value = String(map[r.key] ?? '').trim().toUpperCase()
    return [r.key, pattern.test(value) ? value : fallback(r)]
  })) as Record<TotemReasonKey, string>
}

/** Letra de cada motivo: la guardada en el panel o la que trae por defecto. */
export function ticketLetters(saved: unknown) {
  return cleanLetterMap(saved, 1, (r) => r.letter)
}

/** Dos letras de cada motivo: las guardadas en el panel o las de fábrica. */
export function ticketPrefixes(saved: unknown) {
  return cleanLetterMap(saved, 2, (r) => TOTEM_DEFAULT_PREFIXES[r.key])
}

export function padTicket(n: number, digits: number) {
  return String(n).padStart(digits, '0')
}

export type TicketSettings = {
  type: TotemTicketType
  format: TotemTicketFormat
  digits: number
  separator: TotemTicketSeparator
  letters: Record<TotemReasonKey, string>
  prefixes: Record<TotemReasonKey, string>
}

export function ticketSettingsFrom(row: Record<string, any> | null | undefined): TicketSettings {
  const type = cleanTicketType(row?.ticketType ?? TOTEM_DEFAULTS.ticketType)
  return {
    type,
    format: cleanTicketFormat(type, row?.ticketFormat ?? TOTEM_DEFAULTS.ticketFormat),
    digits: cleanTicketDigits(row?.ticketDigits ?? TOTEM_DEFAULTS.ticketDigits),
    separator: cleanTicketSeparator(row?.ticketSeparator),
    letters: ticketLetters(row?.ticketLetters),
    prefixes: ticketPrefixes(row?.ticketPrefixes),
  }
}

function joinWith(separator: TotemTicketSeparator, autoValue: string, a: string, b: string) {
  const sep = separator === 'auto' ? autoValue : separator === 'dash' ? '-' : separator === 'space' ? ' ' : ''
  return `${a}${sep}${b}`
}

/**
 * Fila a la que pertenece el código: cada fila numera aparte. Para los formatos aleatorios la fila
 * solo sirve para contar; el código no depende del orden.
 */
export function ticketSeries(settings: TicketSettings, reason: TotemReasonKey) {
  switch (settings.format) {
    case 'sequential': return '#'
    case 'random-number': return '#?'
    case 'reason-letter': return settings.letters[reason]
    case 'reason-two-letters': return settings.prefixes[reason]
    case 'rotating-letter': return '@'
    case 'reason-letter-random': return `${settings.letters[reason]}?`
    case 'random': return '*'
    case 'random-mixed': return '*m'
  }
}

/**
 * Arma el código. `order` es el lugar en su fila (1, 2, 3…); `random` devuelve un número en [0, 1)
 * y en el servidor sale de crypto para que no se pueda predecir.
 */
export function buildTicketCode(settings: TicketSettings, reason: TotemReasonKey, order: number, random: () => number = Math.random) {
  const pick = (chars: string) => chars[Math.floor(random() * chars.length)]
  const { digits, separator } = settings
  switch (settings.format) {
    case 'sequential':
      return padTicket(order, digits)
    case 'random-number':
      // Primer dígito distinto de 0 para que no parezca "007".
      return pick('123456789') + Array.from({ length: digits - 1 }, () => pick('0123456789')).join('')
    case 'reason-letter':
      return joinWith(separator, '', settings.letters[reason], padTicket(order, digits))
    case 'reason-two-letters':
      return joinWith(separator, '', settings.prefixes[reason], padTicket(order, digits))
    case 'rotating-letter': {
      const capacity = 10 ** digits - 1
      const letter = TOTEM_TICKET_ALPHABET[Math.floor((order - 1) / capacity) % TOTEM_TICKET_ALPHABET.length]
      return joinWith(separator, '', letter, padTicket(((order - 1) % capacity) + 1, digits))
    }
    case 'reason-letter-random':
      return joinWith(separator, '-', settings.letters[reason], pick('123456789') + Array.from({ length: digits - 1 }, () => pick('0123456789')).join(''))
    case 'random': {
      const letters = Array.from({ length: 3 }, () => pick(TOTEM_TICKET_ALPHABET)).join('')
      return joinWith(separator, '-', letters, Array.from({ length: 2 }, () => pick(SAFE_DIGITS)).join(''))
    }
    case 'random-mixed': {
      // Siempre al menos una letra y un número, mezclados.
      const chars = [pick(TOTEM_TICKET_ALPHABET), pick(SAFE_DIGITS), pick(TOTEM_TICKET_ALPHABET + SAFE_DIGITS), pick(TOTEM_TICKET_ALPHABET + SAFE_DIGITS)]
      for (let i = chars.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [chars[i], chars[j]] = [chars[j], chars[i]] }
      return joinWith(separator, '', chars.slice(0, 2).join(''), chars.slice(2).join(''))
    }
  }
}

/** Ejemplo fijo para el panel (no aleatorio, así no cambia en cada render). */
export function ticketExample(settings: TicketSettings, reason: TotemReasonKey = 'buy-new', order = 7) {
  const fixed = [0.42, 0.13, 0.77, 0.58, 0.1, 0.95, 0.2, 0.66]
  let i = 0
  return buildTicketCode(settings, reason, order, () => fixed[i++ % fixed.length])
}

/** Pantalla de turnos para TV (/totem/pantalla): lo que ve la sala de espera. */
export const TOTEM_VOICE_MODES = [
  { value: 'off', label: 'Sin voz', hint: 'Solo el sonido de llamado.' },
  { value: 'browser', label: 'Voz del navegador', hint: 'Gratis. La voz depende del TV o la computadora.' },
  { value: 'ai', label: 'Voz con IA', hint: 'Audio natural creado por un servicio de voz. Cada frase nueva se crea una vez y después se repite igual.' },
] as const

export const TOTEM_VOICE_TEXT_MODES = [
  { value: 'template', label: 'Frase fija (plantilla)', hint: 'Siempre la frase de abajo, completada con los datos del llamado.' },
  { value: 'ai', label: 'Redactada por IA', hint: 'La IA arma una frase natural explicando a dónde ir. La misma situación repite el mismo texto.' },
] as const

export type TotemBoardEntry = {
  id: string
  code: string
  location: string
  directions: string
  /** Frase de la pantalla ya armada con la plantilla. */
  screenText: string
  /** Lo que se dice en voz alta (plantilla o IA). */
  announcement: string
  /** Audio creado por IA para este llamado, o vacío si se usa la voz del navegador. */
  audioUrl: string
  /** Nombre corto ("Marta G.") solo si el administrador lo activó. */
  label: string
  reasonLabel: string
  advisor: string
  calledAt: string | null
  status: string
  /** Sonido propio del lugar al que lo llaman (si no, el sonido general). */
  callSound?: string
}

export type TotemBoard = {
  active: boolean
  title: string
  sound: boolean
  callSound: string
  callSoundUrl: string
  callVolume: number
  callRepeat: number
  voiceMode: string
  now: string
  called: TotemBoardEntry[]
  waiting: TotemBoardEntry[]
  waitingCount: number
}

/** "Marta Gómez Pérez" → "Marta G." para mostrar en público sin el apellido completo. */
/** Nombre para la pantalla pública según cómo se elige mostrar el apellido. */
export function publicBoardName(name: string, surname: string) {
  const [first = '', ...rest] = name.trim().split(/\s+/)
  if (!first) return ''
  const last = rest.join(' ')
  if (surname === 'hide' || !last) return first
  return surname === 'full' ? `${first} ${last}` : `${first} ${last[0].toUpperCase()}.`
}

export function shortPublicName(name: string) {
  const [first = '', second = ''] = name.trim().split(/\s+/)
  return first ? `${first}${second ? ` ${second[0].toUpperCase()}.` : ''}` : ''
}
