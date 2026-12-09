import { pushSettings } from './sync'
// Configuraciones de la versión offline: se guardan en este navegador (localStorage).
import { TOTEM_REASONS } from '@/features/totem/options'
import type { TotemLayout } from '@/features/totem/TotemScreen'

export type Theme = { key: string; label: string; vars: Record<string, string> }
export const THEMES: Theme[] = [
  { key: 'elvis', label: 'Elvis noche (original)', vars: { '--t-bg': '#070707', '--t-panel': '#121212', '--t-line': '#2a2a2a', '--t-ink': '#f5f3ee', '--t-neon': '#fff459', '--t-fire': '#fff459', '--t-panel-2': '#121212', '--t-mute': '#f5f3eeaa' } },
  { key: 'chapa', label: 'Chapa Elvis (marca)', vars: { '--t-bg': '#141c2c', '--t-panel': '#1d283d', '--t-panel-2': '#25324b', '--t-line': '#3a4c70', '--t-ink': '#f7f5f0', '--t-mute': '#aab6cf', '--t-neon': '#ffe94a', '--t-fire': '#c9a04a' } },
  { key: 'fuego', label: 'Fuego', vars: { '--t-bg': '#0d0302', '--t-panel': '#1b0806', '--t-panel-2': '#260c08', '--t-line': '#3a1610', '--t-neon': '#ff7a3d', '--t-fire': '#ff3b1f' } },
  { key: 'grafito', label: 'Grafito', vars: { '--t-bg': '#16181c', '--t-panel': '#20232a', '--t-panel-2': '#2a2e37', '--t-line': '#353a45', '--t-neon': '#e9eef7', '--t-fire': '#8aa4ff', '--t-mute': '#a3abb9' } },
  { key: 'azul', label: 'Azul agencia', vars: { '--t-bg': '#050b18', '--t-panel': '#0c1730', '--t-panel-2': '#13213f', '--t-line': '#1f3260', '--t-neon': '#5cc8ff', '--t-fire': '#2f6bff', '--t-mute': '#93a5c6' } },
  { key: 'verde', label: 'Verde', vars: { '--t-bg': '#04100a', '--t-panel': '#0b1d13', '--t-panel-2': '#11281b', '--t-line': '#1d3d2a', '--t-neon': '#6dffa8', '--t-fire': '#17b26a', '--t-mute': '#94b3a1' } },
  { key: 'dorado', label: 'Dorado elegante', vars: { '--t-bg': '#0b0906', '--t-panel': '#17130c', '--t-panel-2': '#211b11', '--t-line': '#3a2f1c', '--t-neon': '#e8c46a', '--t-fire': '#b8862b', '--t-mute': '#b3a68c' } },
  { key: 'blanco', label: 'Elvis blanco (marca)', vars: { '--t-bg': '#f6f7fa', '--t-panel': '#ffffff', '--t-panel-2': '#eef1f6', '--t-line': '#c3ccdb', '--t-ink': '#141c2c', '--t-mute': '#5b6a85', '--t-neon': '#141c2c', '--t-on-neon': '#ffe94a', '--t-fire': '#c9a04a', '--t-ok': '#13864f', '--t-bad': '#cc3426', '--t-veil': '#f6f7fa', '--t-halo': '#ffffff' } },
  { key: 'claro', label: 'Claro (de día)', vars: { '--t-bg': '#f4f2ee', '--t-panel': '#ffffff', '--t-panel-2': '#e4ddd1', '--t-line': '#b8ae9e', '--t-ink': '#16130f', '--t-mute': '#6b655b', '--t-neon': '#c22800', '--t-on-neon': '#ffffff', '--t-fire': '#e83000', '--t-veil': '#f4f2ee', '--t-halo': '#ffffff' } },
  { key: 'contraste', label: 'Alto contraste', vars: { '--t-bg': '#000000', '--t-panel': '#000000', '--t-panel-2': '#111111', '--t-line': '#ffffff', '--t-ink': '#ffffff', '--t-mute': '#e6e6e6', '--t-neon': '#ffff00', '--t-fire': '#ff9900' } },
]

export type Settings = {
  idleSeconds: number; sound: boolean; callSound: string; volume: number; boost: number; repeat: number; theme: string
  /** Estilo de botones y marcos en todas las pantallas (ver SHAPES). */
  shape?: string
  welcomeTitle: string; welcomeSubtitle: string; thankYouMessage: string
  /** Lugares a los que Recepción llama (Box 1, Gestoría…). Se editan desde Recepción. */
  places?: string[]
  /** Teclado en pantalla en Configuraciones y Recepción: automático (solo táctil), siempre o nunca. */
  keyboard?: 'auto' | 'always' | 'never'
  /** 'quick': los pasos que se elijan (como siempre). 'full': pide todos los datos (DNI, celular, nombre y apellido, motivo y auto). */
  registration?: 'quick' | 'full'
  /** Nombre en la Pantalla de turnos: si se muestra y cómo va el apellido. */
  boardName?: { show: boolean; surname: 'hide' | 'initial' | 'full' }
  /** Sonido de llamada de cada lugar (por nombre del lugar). Sin elegir: el sonido general. */
  placeSounds?: Record<string, string>
  /** 'all': todos los botones juntos después del nombre (versión clásica). 'groups': primero el grupo. */
  reasonsMode: 'all' | 'groups'
  security: { lock: boolean; salt: string; hash: string; totp: boolean; totpSecret: string; fullscreen: boolean; hideMenu: boolean; lockMenu: boolean; revealSeconds?: number }
  screens: { identify: boolean; dni: boolean; phone: boolean; anonymous: boolean; name: boolean; surname?: boolean; vehicle: boolean; groups: boolean
    /** Después del DNI pide el celular (y al revés). *Skip: muestra el botón "Prefiero no decirlo" en ese segundo paso. */
    dniThenPhone?: boolean; dniThenPhoneSkip?: boolean; phoneThenDni?: boolean; phoneThenDniSkip?: boolean
    /** Botón "Prefiero no decirlo" en el paso del nombre y en el del apellido (por defecto, sí). */
    nameSkip?: boolean; surnameSkip?: boolean }
  /** Texto y descripción propios de cada forma de registrarse (dni, phone, anonymous). Vacío: el de fábrica. */
  idTexts?: Record<string, { label?: string; hint?: string }>
  layout: TotemLayout
  customSounds: { key: string; label: string; data: string; seconds: number }[]
  /** Fondos propios subidos desde Configuraciones: quedan en la lista junto a los incluidos. Se eligen con "own:<key>". */
  customBackgrounds?: { key: string; label: string; data: string }[]
  customThemes: Theme[]
  images: { logo: string; background: string; backgroundDim: number; fit?: 'cover' | 'contain'; general?: string; generalDim?: number; board?: string; boardDim?: number; reception?: string; receptionDim?: number }
  contrast: { textShadow: boolean; textOutline: boolean; logoShadow: boolean; logoOutline: boolean; welcomeLogo: boolean
    /** Sombra del logo: oscuridad 0 (transparente) a 100 (negro absoluto) y área (desenfoque en px). */
    logoShadowDark?: number; logoShadowSize?: number }
}

/** Textos de fábrica de cada forma de registrarse en el tótem offline. "anonymous" es la forma por nombre. */
export const ID_TEXT_DEFAULTS: Record<string, { label: string; hint: string }> = {
  dni: { label: 'Con mi DNI', hint: 'Te reconocemos si ya viniste' },
  phone: { label: 'Con mi celular', hint: 'Te podemos escribir por WhatsApp' },
  anonymous: { label: 'Con mi nombre', hint: 'Te llamamos por tu nombre' },
}

const ICON_OF: Record<string, string> = { 'buy-new': 'nuevo', 'buy-used': 'auto', 'sell-used': 'dinero', 'plan-canje': 'canje', 'trade-new': 'cambio', financing: 'banco', pickup: 'llave', appointment: 'agenda', paperwork: 'papeles', other: 'consulta' }
export function defaultSettings(): Settings {
  return {
    // Predeterminado elegido por la agencia: Elvis noche con amarillo neón, fachada de día en la bienvenida y pared lisa en el resto.
    customSounds: [],
    customThemes: [],
    images: { logo: '', background: 'preset:fachada-dia', backgroundDim: 0, fit: 'cover', general: 'preset:pared-lisa', generalDim: 80 },
    contrast: { textShadow: true, textOutline: false, logoShadow: true, logoOutline: false, welcomeLogo: false, logoShadowDark: 55, logoShadowSize: 10 },
    reasonsMode: 'all',
    security: { lock: false, salt: '', hash: '', totp: false, totpSecret: '', fullscreen: false, hideMenu: false, lockMenu: false, revealSeconds: 20 },
    idleSeconds: 45, sound: true, callSound: 'chime', volume: 80, boost: 1, repeat: 1, theme: 'elvis', shape: 'actual',
    welcomeTitle: 'Bienvenido!', welcomeSubtitle: '', thankYouMessage: 'En breve un asesor te atiende. ¡Gracias por venir!',
    screens: { identify: true, dni: true, phone: true, anonymous: true, name: true, vehicle: true, groups: true },
    layout: {
      buttons: TOTEM_REASONS.filter((r) => r.defaultOn).map((r) => ({ key: r.key, label: r.label, hint: r.hint, icon: ICON_OF[r.key], asksVehicle: r.asksVehicle })),
      groups: [
        { key: 'g-buy', label: 'Comprar un auto', hint: '0 km o usado', icon: 'auto', buttons: ['buy-new', 'buy-used'] },
        { key: 'g-mine', label: 'Mi auto', hint: 'Venderlo o entregarlo como parte de pago', icon: 'canje', buttons: ['sell-used', 'plan-canje', 'trade-new'] },
        { key: 'g-money', label: 'Financiación y papeles', hint: 'Créditos, cuotas, transferencias', icon: 'banco', buttons: ['financing', 'paperwork'] },
        { key: 'g-have', label: 'Ya tengo turno o compra', hint: 'Retirar mi unidad o una cita', icon: 'agenda', buttons: ['pickup', 'appointment'] },
        { key: 'g-other', label: 'Otro motivo', hint: 'Consulta general', icon: 'consulta', buttons: ['other'] },
      ],
    },
  }
}

const KEY = 'elvis-totem-offline-settings'
export function loadSettings(): Settings {
  const d = defaultSettings()
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s?.welcomeSubtitle === 'Tocá la pantalla para avisarnos que llegaste') s.welcomeSubtitle = ''; if (s) return { ...d, ...s, screens: { ...d.screens, ...s.screens }, layout: s.layout ?? d.layout, images: { ...d.images, ...s.images }, contrast: { ...d.contrast, ...s.contrast }, security: { ...d.security, ...s.security } } } catch {}
  return d
}
/** Guarda. Devuelve false si el navegador no tiene lugar (imágenes o sonidos muy pesados). */
export function saveSettings(s: Settings): boolean {
  let ok = true
  const json = JSON.stringify(s)
  try { localStorage.setItem(KEY, json) } catch { ok = false }
  if (ok) void pushSettings(json)
  registerSounds(s)
  window.dispatchEvent(new Event('elvis-settings'))
  return ok
}
/** Pone los sonidos propios donde los busca sounds.ts. */
export const DEFAULT_PLACES = ['Box 1', 'Box 2', 'Escritorio de ventas', 'Gestoría']
export const placesOf = (s: Settings) => (s.places && s.places.length ? s.places : DEFAULT_PLACES)
export function registerSounds(s: Settings) {
  const w = window as any
  w.__TOTEM_SOUNDS__ = w.__TOTEM_SOUNDS__ || {}
  w.__TOTEM_SOUND_SECONDS__ = w.__TOTEM_SOUND_SECONDS__ || {}
  for (const c of s.customSounds) { w.__TOTEM_SOUNDS__[c.key] = c.data; w.__TOTEM_SOUND_SECONDS__[c.key] = c.seconds }
  // Fondos propios: donde los busca resolveImage ("own:<key>").
  w.__TOTEM_OWN_BG__ = Object.fromEntries((s.customBackgrounds ?? []).map((b) => [b.key, b.data]))
}
/** Temas de fábrica (con los cambios que se les hayan hecho) y después los propios. */
export function allThemes(s: Settings): (Theme & { edited?: boolean })[] {
  const own = (k: string) => s.customThemes.find((c) => c.key === k)
  return [...THEMES.map((t) => (own(t.key) ? { ...own(t.key)!, edited: true } : t)), ...s.customThemes.filter((c) => !THEMES.some((t) => t.key === c.key))]
}
export const isBuiltInTheme = (key: string) => THEMES.some((t) => t.key === key)
export const builtInTheme = (key: string) => THEMES.find((t) => t.key === key)
export function themeVars(key: string, s?: Settings) { return readable((s ? allThemes(s) : THEMES).find((t) => t.key === key)?.vars ?? {}).vars }

// ===== Legibilidad: si una combinación de colores no se puede leer, se corrige el color de apoyo =====
/** Colores de fábrica (los mismos que totem.css): completan lo que un tema no define. */
export const BASE_VARS: Record<string, string> = { '--t-bg': '#070707', '--t-panel': '#121212', '--t-panel-2': '#1a1a1a', '--t-line': '#2a2a2a', '--t-ink': '#f5f3ee', '--t-mute': '#a29d93', '--t-neon': '#fff459', '--t-on-neon': '#120e06', '--t-fire': '#e83000', '--t-ok': '#3ddc84', '--t-bad': '#ff6b5a' }
function rgb(c: string): [number, number, number, number] {
  let h = (c || '').trim().replace('#', '')
  if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join('')
  const n = parseInt(h.slice(0, 6), 16), a = h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1
  return Number.isNaN(n) ? [0, 0, 0, 1] : [n >> 16 & 255, n >> 8 & 255, n & 255, a]
}
const hex = ([r, g, b]: number[]) => '#' + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')
/** Mezcla a con b: t=0 es a, t=1 es b. */
export function mix(a: string, b: string, t: number) { const x = rgb(a), y = rgb(b); return hex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t)) }
/** Color sólido tal como se ve sobre el fondo (los #rrggbbaa se mezclan con el fondo). */
const solid = (c: string, over: string) => { const x = rgb(c); return x[3] >= 1 ? hex(x) : mix(over, hex(x), x[3]) }
const lum = (c: string) => { const v = rgb(c).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
export function contrast(a: string, b: string) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const bestText = (bg: string) => (contrast('#111111', bg) >= contrast('#f7f7f7', bg) ? '#111111' : '#f7f7f7')

/** Revisa el tema y corrige lo que no se lee. Devuelve los colores finales y qué se cambió (para avisar en el editor).
 *  Además de lo ilegible, sube un poco lo justo para que aguante reflejos y luz de ventana (piso de legibilidad):
 *  texto 7:1, texto suave 4,5:1 (sobre tarjetas y recuadros internos), bordes 1,6:1 contra el fondo.
 *  Solo se avisa en el editor cuando algo de verdad no se leía; el refuerzo del piso es silencioso. */
export function readable(vars: Record<string, string>): { vars: Record<string, string>; fixed: string[] } {
  const v = { ...BASE_VARS, ...vars }
  const fixed: string[] = []
  const P = v['--t-panel'], B = v['--t-bg']
  const set = (k: string, val: string, why: string) => { if (v[k] !== val) { v[k] = val; fixed.push(why) } }
  /** Acerca el color "c" a "toward" de a poco hasta que cumpla con todos los fondos. */
  const lift = (c: string, toward: string, over: string[], min: number) => {
    let out = c
    for (let t = 0.08; over.some((o) => contrast(out, o) < min) && t <= 1.001; t += 0.08) out = mix(c, toward, t)
    return out
  }
  // Texto: tiene que leerse sobre las tarjetas y el fondo.
  if (contrast(solid(v['--t-ink'], P), P) < 4) set('--t-ink', bestText(P), 'Texto')
  v['--t-ink'] = lift(solid(v['--t-ink'], P), bestText(P), [P, B], 7)
  const I = v['--t-ink']
  // Recuadros internos: si el texto no se lee encima, pasan a ser un tono apenas distinto de las tarjetas.
  if (contrast(I, solid(v['--t-panel-2'], P)) < 4) set('--t-panel-2', mix(P, I, 0.07), 'Recuadros internos')
  const P2 = solid(v['--t-panel-2'], P)
  // Texto suave: legible pero más tenue que el texto.
  if (contrast(solid(v['--t-mute'], P), P) < 2.8) set('--t-mute', mix(I, P, 0.35), 'Texto suave')
  // También sobre el fondo con foto (la foto aclarada u oscurecida queda un poco más gris que el color de fondo).
  v['--t-mute'] = lift(solid(v['--t-mute'], P), I, [P, P2, solid(B, '#000'), mix(solid(B, '#000'), '#808080', 0.35)], 4.5)
  // Bordes: que se distingan de las tarjetas y del fondo.
  if (contrast(solid(v['--t-line'], P), P) < 1.2 && contrast(solid(v['--t-line'], B), B) < 1.2) set('--t-line', mix(P, I, 0.3), 'Bordes')
  v['--t-line'] = lift(solid(v['--t-line'], B), I, [B], 1.6)
  v['--t-line'] = lift(v['--t-line'], I, [P], 1.3)
  // Letras sobre el color principal y sobre el secundario.
  if (contrast(v['--t-on-neon'], solid(v['--t-neon'], P)) < 3.5) set('--t-on-neon', bestText(solid(v['--t-neon'], P)), 'Letras sobre el color principal')
  else if (contrast(v['--t-on-neon'], solid(v['--t-neon'], P)) < 4.5) v['--t-on-neon'] = bestText(solid(v['--t-neon'], P))
  v['--t-on-fire'] = bestText(solid(v['--t-fire'], P))
  // Tonos derivados (antes eran grises fijos que en los temas claros no se veían):
  v['--t-sub'] = mix(I, P, 0.15) // subtítulos ("En breve un asesor te atiende…", "Acercate a…")
  v['--t-press'] = mix(P, I, 0.14) // tecla mientras se aprieta
  // Placeholder ("Tu nombre", "__.___.___") y botones apagados: tenues pero visibles (3:1).
  v['--t-hint'] = lift(mix(I, P, 0.62), I, [P, P2], 3)
  v['--t-bad-ink'] = lift(solid(v['--t-bad'], P), I, [P], 4.5)
  // Color principal usado como letra, ícono o borde (códigos de turno, íconos, lo elegido): si casi no se ve
  // sobre las tarjetas, se usa un tono del mismo color acercado al texto. Los botones rellenos no cambian.
  // Si se eligió "Íconos y detalles" a mano, se parte de ese color.
  const base = solid(vars['--t-accent'] || v['--t-neon'], P)
  let acc = base
  for (let t = 0.15; contrast(acc, P) < 3 && t <= 1; t += 0.15) acc = mix(base, I, t)
  v['--t-accent'] = acc
  if (acc !== base) fixed.push('Íconos y detalles')
  return { vars: v, fixed }
}
/** Tema claro o oscuro según el color de las tarjetas (no según el nombre): los temas propios claros también se arreglan. */
export function isLightTheme(vars: Record<string, string>) { return lum(solid({ ...BASE_VARS, ...vars }['--t-panel'], '#ffffff')) > 0.35 }
/** Avisos que no se corrigen solos (son decisiones de diseño): el color principal casi no se ve. */
export function themeWarnings(vars: Record<string, string>) {
  const v = { ...BASE_VARS, ...vars }, P = v['--t-panel'], out: string[] = []
  if (contrast(solid(v['--t-neon'], P), P) < 1.6) out.push('El color principal es casi igual a las tarjetas: los botones rellenos (como "Tocá para empezar") casi no se van a ver. Los códigos de turno y los íconos usan "Íconos y detalles", que se ajusta solo.')
  if (contrast(solid(v['--t-fire'], P), P) < 1.4) out.push('El color secundario casi no se distingue de las tarjetas: el turno siguiente no se va a destacar.')
  return out
}

/** CSS de las imágenes propias: logo (tótem y pantalla de turnos) y fondo de la bienvenida. */
/** Fondos listos para usar (fotos de la fachada con el logo). Van guardados como "preset:clave". */
export const PRESET_BACKGROUNDS: { key: string; label: string }[] = [
  { key: 'fachada-dia', label: 'Fachada de día' }, { key: 'fachada-noche', label: 'Fachada de noche' },
  { key: 'cartel-dia', label: 'Cartel de día' }, { key: 'cartel-noche', label: 'Cartel de noche' },
  { key: 'pared-logo', label: 'Pared con logo' }, { key: 'pared-logo-brillo', label: 'Pared con logo y brillo' },
  { key: 'pared-lisa', label: 'Pared lisa' }, { key: 'pared-brillo', label: 'Pared con brillo' },
]
export function resolveImage(src: string) {
  // Primero la completa; si el archivo llegó cortado (vistas previas), la liviana que va al principio.
  const w = window as any
  if (src.startsWith('own:')) return w.__TOTEM_OWN_BG__?.[src.slice(4)] ?? ''
  if (!src.startsWith('preset:')) return src
  const k = src.slice(7)
  return w.__TOTEM_BACKGROUNDS__?.[k] ?? w.__TOTEM_BACKGROUNDS_LITE__?.[k] ?? ''
}
/** Segundos que hay que mantener apretada la esquina (o OK del control) para que aparezca el menú oculto. */
export const revealMs = (s: Settings) => ([5, 10, 15, 20, 25, 30].includes(Number(s.security.revealSeconds)) ? Number(s.security.revealSeconds) : 20) * 1000

export function imagesCss(s: Settings) {
  const { logo, backgroundDim } = s.images
  const background = resolveImage(s.images.background)
  let css = ''
  if (logo) css += `.totem-logo,.totem-bar-logo,.tvb-logo{background:url("${logo}") center/contain no-repeat}.totem-logo>*,.totem-bar-logo>*,.tvb-logo>*{visibility:hidden}`
  // Solo en la bienvenida (los demás pasos quedan con el color del tema, así se leen bien los botones).
  // Con el logo de la bienvenida apagado, el texto baja para que se vea el cartel de la foto.
  // "Llenar" (por defecto): la foto cubre toda la pantalla, sin bordes (se recorta lo que sobra).
  // "Entera": se ve completa y lo que sobra se rellena con la misma foto desenfocada.
  if (background) {
    const fit = s.images.fit === 'contain' ? 'contain' : 'cover'
    const W = '.totem-screen:not(.tvb):has(.totem-welcome)'
    css += `${W}{background:var(--t-bg)!important;isolation:isolate;overflow:hidden}`
      + `${W}::before{content:"";position:absolute;inset:0;z-index:-2;background:url("${background}") center/cover no-repeat;filter:blur(28px) brightness(.45);transform:scale(1.12)}`
      + `${W}::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(color-mix(in srgb,var(--t-veil,#000) ${backgroundDim}%,transparent),color-mix(in srgb,var(--t-veil,#000) ${backgroundDim}%,transparent)),url("${background}") center/${fit} no-repeat}`
  }
  // Fondo general: todas las demás pantallas del tótem (pasos, gracias) y la Pantalla de turnos. Siempre llena la pantalla.
  const general = resolveImage(s.images.general || '')
  if (general) {
    const G = '.totem-screen:not(:has(.totem-welcome))'
    const d = (s.images.generalDim ?? 60) / 100
    css += `${G}{isolation:isolate}${G}::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(color-mix(in srgb,var(--t-veil,#000) ${Math.round(d * 100)}%,transparent),color-mix(in srgb,var(--t-veil,#000) ${Math.round(d * 100)}%,transparent)),url("${general}") center/cover no-repeat}`
  }
  // Fondos propios de la Pantalla de turnos y de Recepción (reemplazan al general ahí).
  const board = resolveImage(s.images.board || '')
  if (board) {
    const d = (s.images.boardDim ?? 60) / 100
    css += `.totem-screen.tvb{isolation:isolate}.totem-screen.tvb::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(color-mix(in srgb,var(--t-veil,#000) ${Math.round(d * 100)}%,transparent),color-mix(in srgb,var(--t-veil,#000) ${Math.round(d * 100)}%,transparent)),url("${board}") center/cover no-repeat}`
  }
  const reception = resolveImage(s.images.reception || '')
  if (reception) {
    const d = (s.images.receptionDim ?? 60) / 100
    css += `.totem:has(.off-rec){background:linear-gradient(color-mix(in srgb,var(--t-veil,#000) ${Math.round(d * 100)}%,transparent),color-mix(in srgb,var(--t-veil,#000) ${Math.round(d * 100)}%,transparent)),url("${reception}") center/cover no-repeat!important}`
  }
  if (background && !s.contrast.welcomeLogo) css += `.totem-welcome{justify-content:flex-end!important;padding-bottom:max(10vh,calc(50vh - 28vw))!important}@media (orientation:portrait){.totem-welcome{padding-bottom:12vh!important}}`
  // Sombra y contorno de textos y logo (activables por separado) y logo de la bienvenida.
  const c = s.contrast
  // Sombra negra del logo: una capa que se abre hacia abajo según el área y otra pegada que oscurece el centro;
  // con oscuridad 100 queda negro absoluto alrededor.
  const shadow = (dark: number, size: number): [number, number, string][] => {
    const a = Math.max(0, Math.min(100, dark)) / 100
    if (!a) return []
    const col = `rgba(0,0,0,${a})`
    const layers: [number, number, string][] = [[Math.round(size * 0.3), size, col], [0, Math.max(1, Math.round(size / 2)), col]]
    // Más oscuridad = más capas apiladas, así con 100% el centro llega a negro absoluto.
    if (a >= 0.6) layers.push([0, Math.max(1, Math.round(size / 3)), col])
    if (a >= 0.9) layers.push([0, Math.max(1, Math.round(size / 4)), col], [0, Math.max(1, Math.round(size / 1.5)), col])
    return layers
  }
  const O = (n: number) => [[-n, -n], [n, -n], [-n, n], [n, n], [0, -n], [0, n], [-n, 0], [n, 0]]
  const text = [...(c.textOutline ? O(1.5).map(([x, y]) => `${x}px ${y}px 0 var(--t-halo,#000)`) : []), ...(c.textShadow ? ['0 4px 14px color-mix(in srgb,var(--t-halo,#000) 60%,transparent)'] : [])]
  css += `.totem-welcome h1,.totem-welcome .totem-sub,.totem-step h2,.totem-help,.totem-center h1,.totem-center .totem-sub{text-shadow:${text.join(',') || 'none'}!important}`
  const logoF = [...(c.logoOutline ? O(1).slice(0, 4).map(([x, y]) => `drop-shadow(${x}px ${y}px 0 var(--t-halo,#000))`) : []), ...(c.logoShadow ? shadow(c.logoShadowDark ?? 55, c.logoShadowSize ?? 10).map(([y, b, col]) => `drop-shadow(0 ${y}px ${b}px ${col})`) : [])]
  css += `.totem-logo,.totem-bar-logo,.tvb-logo{filter:${logoF.join(' ') || 'none'}!important}`
  if (!c.welcomeLogo) css += `.totem-welcome .totem-logo{display:none!important}`
  // Temas claros: sobre la foto de la bienvenida las letras van blancas con sombra oscura (si no, no se leen).
  if (background) css += `.totem[data-tone=light] .totem-welcome{--t-halo:#000}.totem[data-tone=light] .totem-welcome :is(h1,.totem-sub){color:#fff!important}`
  return css
}

/** Estilos de botones y marcos. rk multiplica lo redondeado de todas las esquinas (1 = como venía). */
export const SHAPES: { key: string; label: string; hint: string; rk: number }[] = [
  { key: 'actual', label: 'Actual', hint: 'Esquinas apenas redondeadas, como venía', rk: 1 },
  { key: 'recto', label: 'Recto', hint: 'Esquinas rectas: serio y prolijo', rk: 0.25 },
  { key: 'suave', label: 'Suave', hint: 'Más redondeado, moderno y limpio', rk: 2 },
  { key: 'burbuja', label: 'Burbuja', hint: 'Muy redondeado y amigable. Los botones tienen las puntas redondas', rk: 3 },
  { key: 'flotante', label: 'Flotante', hint: 'Redondeado, sin bordes y con sombra: las tarjetas parecen flotar', rk: 2.4 },
  { key: 'marco', label: 'Marco grueso', hint: 'Redondeado con bordes más gruesos. Se distingue bien desde lejos', rk: 1.8 },
]

// ===== Este equipo: luz del lugar, tipo de pantalla y tema de noche (cada equipo tiene lo suyo, no se copia) =====
export type Device = {
  /** normal | bright (cerca de una ventana o con sol) | dim (sala con poca luz) */
  light: 'normal' | 'bright' | 'dim'
  /** auto | tv (televisor) | kiosk (tótem táctil) | phone (celular o tablet) */
  screen: 'auto' | 'tv' | 'kiosk' | 'phone'
  /** Cambia de tema a la noche: desde/hasta en "HH:MM". */
  night: { on: boolean; theme: string; from: string; to: string }
}
const DEVICE_KEY = 'elvis-device'
export function loadDevice(): Device {
  const d: Device = { light: 'normal', screen: 'auto', night: { on: false, theme: 'elvis', from: '20:00', to: '07:00' } }
  try { const x = JSON.parse(localStorage.getItem(DEVICE_KEY) || 'null'); if (x) return { ...d, ...x, night: { ...d.night, ...x.night } } } catch {}
  return d
}
export function saveDevice(d: Device) { try { localStorage.setItem(DEVICE_KEY, JSON.stringify(d)) } catch {} window.dispatchEvent(new Event('elvis-settings')) }
const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return (h || 0) * 60 + (m || 0) }
/** ¿Es de noche según el horario de este equipo? (el horario puede pasar la medianoche: 20:00 a 07:00). */
export function isNight(d: Device, now = new Date()) {
  if (!d.night.on) return false
  const n = now.getHours() * 60 + now.getMinutes(), a = mins(d.night.from), b = mins(d.night.to)
  return a === b ? false : a < b ? n >= a && n < b : n >= a || n < b
}
/** Tema que se ve ahora en este equipo: el de noche dentro del horario, si no el elegido en Apariencia. */
export function activeTheme(s: Settings, d = loadDevice(), now = new Date()) {
  return isNight(d, now) && allThemes(s).some((t) => t.key === d.night.theme) ? d.night.theme : s.theme
}
