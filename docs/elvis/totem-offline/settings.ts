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
  { key: 'claro', label: 'Claro (de día)', vars: { '--t-bg': '#f4f2ee', '--t-panel': '#ffffff', '--t-panel-2': '#ebe7e0', '--t-line': '#d6d0c6', '--t-ink': '#16130f', '--t-mute': '#6b655b', '--t-neon': '#c22800', '--t-fire': '#e83000', '--t-veil': '#f4f2ee', '--t-halo': '#ffffff' } },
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
  screens: { identify: boolean; dni: boolean; phone: boolean; anonymous: boolean; name: boolean; surname?: boolean; vehicle: boolean; groups: boolean }
  layout: TotemLayout
  customSounds: { key: string; label: string; data: string; seconds: number }[]
  customThemes: Theme[]
  images: { logo: string; background: string; backgroundDim: number; fit?: 'cover' | 'contain'; general?: string; generalDim?: number; board?: string; boardDim?: number; reception?: string; receptionDim?: number }
  contrast: { textShadow: boolean; textOutline: boolean; logoShadow: boolean; logoOutline: boolean; welcomeLogo: boolean
    /** Sombras: oscuridad 0 (transparente) a 100 (negro absoluto) y área (desenfoque en px). */
    logoShadowDark?: number; logoShadowSize?: number; textShadowDark?: number; textShadowSize?: number }
}

const ICON_OF: Record<string, string> = { 'buy-new': 'nuevo', 'buy-used': 'auto', 'sell-used': 'dinero', 'plan-canje': 'canje', 'trade-new': 'cambio', financing: 'banco', pickup: 'llave', appointment: 'agenda', paperwork: 'papeles', other: 'consulta' }
export function defaultSettings(): Settings {
  return {
    // Predeterminado elegido por la agencia: Elvis noche con amarillo neón, fachada de día en la bienvenida y pared lisa en el resto.
    customSounds: [],
    customThemes: [],
    images: { logo: '', background: 'preset:fachada-dia', backgroundDim: 0, fit: 'cover', general: 'preset:pared-lisa', generalDim: 80 },
    contrast: { textShadow: true, textOutline: false, logoShadow: true, logoOutline: false, welcomeLogo: false, logoShadowDark: 55, logoShadowSize: 10, textShadowDark: 60, textShadowSize: 14 },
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
}
/** Temas de fábrica (con los cambios que se les hayan hecho) y después los propios. */
export function allThemes(s: Settings): (Theme & { edited?: boolean })[] {
  const own = (k: string) => s.customThemes.find((c) => c.key === k)
  return [...THEMES.map((t) => (own(t.key) ? { ...own(t.key)!, edited: true } : t)), ...s.customThemes.filter((c) => !THEMES.some((t) => t.key === c.key))]
}
export const isBuiltInTheme = (key: string) => THEMES.some((t) => t.key === key)
export const builtInTheme = (key: string) => THEMES.find((t) => t.key === key)
export function themeVars(key: string, s?: Settings) { return (s ? allThemes(s) : THEMES).find((t) => t.key === key)?.vars ?? {} }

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
  if (!src.startsWith('preset:')) return src
  const w = window as any, k = src.slice(7)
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
  // Sombra negra: una capa que se abre hacia abajo según el área y otra pegada que oscurece el centro;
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
  const text = [...(c.textOutline ? O(1.5).map(([x, y]) => `${x}px ${y}px 0 var(--t-halo,#000)`) : []), ...(c.textShadow ? shadow(c.textShadowDark ?? 60, c.textShadowSize ?? 14).map(([y, b, col]) => `0 ${y}px ${b}px ${col}`) : [])]
  css += `.totem-welcome h1,.totem-welcome .totem-sub,.totem-step h2,.totem-help,.totem-center h1,.totem-center .totem-sub{text-shadow:${text.join(',') || 'none'}!important}`
  const logoF = [...(c.logoOutline ? O(1).slice(0, 4).map(([x, y]) => `drop-shadow(${x}px ${y}px 0 var(--t-halo,#000))`) : []), ...(c.logoShadow ? shadow(c.logoShadowDark ?? 55, c.logoShadowSize ?? 10).map(([y, b, col]) => `drop-shadow(0 ${y}px ${b}px ${col})`) : [])]
  css += `.totem-logo,.totem-bar-logo,.tvb-logo{filter:${logoF.join(' ') || 'none'}!important}`
  if (!c.welcomeLogo) css += `.totem-welcome .totem-logo{display:none!important}`
  // Temas claros: sobre la foto de la bienvenida las letras van blancas con sombra oscura (si no, no se leen).
  if (background) css += `.totem:is([data-theme=blanco],[data-theme=claro]) .totem-welcome{--t-halo:#000}.totem:is([data-theme=blanco],[data-theme=claro]) .totem-welcome :is(h1,.totem-sub){color:#fff!important}`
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
