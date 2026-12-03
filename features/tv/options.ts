import { DEFAULT_UPDATE_POLICY, normalizePolicy, type UpdatePolicy } from '../updates/policy'

// Pantallas para Smart TV (Android TV o cualquier navegador). Módulo plano: lo usan el servidor,
// el panel y la página /tv. La app de Android y el asistente de configuración (public/tv-app) usan
// los mismos valores (copiados en JS, sin compilar).

export const TV_VIEWS = [
  { value: 'board', label: 'Pantalla de turnos', hint: 'Quién sigue y a quién se llama. Se mira de lejos.' },
  { value: 'totem', label: 'Tótem de registro', hint: 'Los clientes se anotan con el control remoto, un teclado o un mouse.' },
] as const

export const TV_ORIENTATIONS = [
  { value: 'landscape', label: 'Horizontal', hint: 'El TV como viene.' },
  { value: 'portrait-right', label: 'Vertical (girado a la derecha)', hint: 'El TV colgado de costado, con la parte de arriba hacia la derecha.' },
  { value: 'portrait-left', label: 'Vertical (girado a la izquierda)', hint: 'El TV colgado de costado, con la parte de arriba hacia la izquierda.' },
] as const

export const TV_THEMES = [
  { value: 'dark', label: 'Oscuro', hint: 'Negro con acentos neón (el de fábrica).' },
  { value: 'light', label: 'Claro', hint: 'Fondo claro, ideal para salones con mucha luz.' },
  { value: 'yellow', label: 'Amarillo', hint: 'Amarillo Elvis con letras negras.' },
  { value: 'custom', label: 'Personalizado', hint: 'Elegís los colores.' },
] as const

export type TvView = (typeof TV_VIEWS)[number]['value']
export type TvOrientation = (typeof TV_ORIENTATIONS)[number]['value']
export type TvTheme = (typeof TV_THEMES)[number]['value']

export type TvColors = { bg: string; panel: string; text: string; accent: string }

export const TV_THEME_COLORS: Record<Exclude<TvTheme, 'custom'>, TvColors> = {
  dark: { bg: '#070707', panel: '#121212', text: '#f5f3ee', accent: '#fff459' },
  light: { bg: '#f4f2ec', panel: '#ffffff', text: '#161512', accent: '#c23a00' },
  yellow: { bg: '#ffe94d', panel: '#fff6b0', text: '#141209', accent: '#141209' },
}

export type TvSettings = {
  name: string
  view: TvView
  orientation: TvOrientation
  theme: TvTheme
  colors: TvColors
  backgroundMode: 'none' | 'upload' | 'url'
  backgroundUrl: string
  backgroundDim: number
  overscan: number
  followAuto: boolean
  /** Cuándo se actualizan la pantalla y la app del TV (automático o manual, cada cuánto, en qué horario). */
  updates: UpdatePolicy
}

export const TV_DEFAULTS: TvSettings = {
  name: 'Pantalla',
  view: 'board',
  orientation: 'landscape',
  theme: 'dark',
  colors: { ...TV_THEME_COLORS.dark },
  backgroundMode: 'none',
  backgroundUrl: '',
  backgroundDim: 55,
  overscan: 0,
  followAuto: true,
  updates: { ...DEFAULT_UPDATE_POLICY, when: 'window', from: '04:00', to: '06:00' },
}

const HEX = /^#[0-9a-f]{6}$/i
const pick = <T extends string>(list: ReadonlyArray<{ value: T }>, value: unknown, fallback: T): T =>
  (list.find((o) => o.value === value)?.value ?? fallback)
const clampInt = (value: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(value))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

export function cleanColor(value: unknown, fallback: string) {
  const text = String(value ?? '').trim()
  return HEX.test(text) ? text.toLowerCase() : fallback
}

/** Normaliza lo que llega del panel, del TV o del punto de configuración (solo los campos presentes). */
export function cleanTvSettings(input: Record<string, any>, base: TvSettings = TV_DEFAULTS): TvSettings {
  const has = (key: string) => input[key] !== undefined && input[key] !== null
  const colorsIn = (input.colors && typeof input.colors === 'object') ? input.colors : {}
  const url = has('backgroundUrl') ? String(input.backgroundUrl).trim().slice(0, 500) : base.backgroundUrl
  return {
    name: has('name') ? (String(input.name).replace(/\s+/g, ' ').trim().slice(0, 60) || base.name) : base.name,
    view: has('view') ? pick(TV_VIEWS, input.view, base.view) : base.view,
    orientation: has('orientation') ? pick(TV_ORIENTATIONS, input.orientation, base.orientation) : base.orientation,
    theme: has('theme') ? pick(TV_THEMES, input.theme, base.theme) : base.theme,
    colors: {
      bg: cleanColor(colorsIn.bg, base.colors.bg),
      panel: cleanColor(colorsIn.panel, base.colors.panel),
      text: cleanColor(colorsIn.text, base.colors.text),
      accent: cleanColor(colorsIn.accent, base.colors.accent),
    },
    backgroundMode: has('backgroundMode') && ['none', 'upload', 'url'].includes(input.backgroundMode) ? input.backgroundMode : base.backgroundMode,
    backgroundUrl: /^https:\/\/\S+$/i.test(url) ? url : '',
    backgroundDim: has('backgroundDim') ? clampInt(input.backgroundDim, 0, 90, base.backgroundDim) : base.backgroundDim,
    overscan: has('overscan') ? clampInt(input.overscan, 0, 6, base.overscan) : base.overscan,
    followAuto: has('followAuto') ? Boolean(input.followAuto) : base.followAuto,
    updates: input.updates && typeof input.updates === 'object' ? normalizePolicy({ ...base.updates, ...input.updates }) : base.updates,
  }
}

/** Colores efectivos del tema elegido. */
export function themeColors(settings: Pick<TvSettings, 'theme' | 'colors'>): TvColors {
  return settings.theme === 'custom' ? settings.colors : TV_THEME_COLORS[settings.theme]
}

function hexToRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Claro u oscuro según la luminancia del fondo: define colores secundarios legibles. */
export function isLightColor(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4
}

function mix(a: string, b: string, amount: number) {
  const ca = hexToRgb(a); const cb = hexToRgb(b)
  return `#${ca.map((c, i) => Math.round(c + (cb[i] - c) * amount).toString(16).padStart(2, '0')).join('')}`
}

const rgba = (hex: string, alpha: number) => `rgba(${hexToRgb(hex).join(',')},${alpha})`

/**
 * CSS que se inyecta en el tótem y la pantalla de turnos para aplicar el tema y la imagen de fondo.
 * Sobrescribe las variables de totem.css y los pocos colores fijos.
 */
export function tvThemeCss(settings: Pick<TvSettings, 'theme' | 'colors' | 'backgroundMode' | 'backgroundDim'>, backgroundUrl: string) {
  const c = themeColors(settings)
  const light = isLightColor(c.bg)
  const onAccent = isLightColor(c.accent) ? '#120e06' : '#ffffff'
  const line = mix(c.bg, c.text, light ? 0.16 : 0.14)
  const mute = mix(c.text, c.bg, 0.38)
  const panel2 = mix(c.panel, c.text, light ? 0.05 : 0.04)
  const image = settings.backgroundMode !== 'none' && backgroundUrl ? backgroundUrl.replace(/["\\\n]/g, '') : ''
  const dim = Math.min(90, Math.max(0, settings.backgroundDim)) / 100
  const lines = [
    `.totem.totem{--t-bg:${c.bg};--t-panel:${c.panel};--t-panel-2:${panel2};--t-line:${line};--t-ink:${c.text};--t-mute:${mute};--t-neon:${c.accent};color-scheme:${light ? 'light' : 'dark'}}`,
    `.totem .totem-sub,.totem .tvb-call-where{color:${mix(c.text, c.bg, 0.15)}}`,
    `.totem .totem-display{background:${panel2}}`,
    `.totem .totem-display.is-empty{color:${mute}}`,
    `.totem .totem-card.is-selected,.totem .totem-card:active{background:${rgba(c.accent, 0.14)}}`,
    `.totem .totem-key:active,.totem .totem-kb-key:active{background:${line}}`,
    `.totem .totem-tap,.totem .totem-btn,.totem .totem-key-ok{color:${onAccent}}`,
    `.totem .tvb-call-code,.totem .totem-turn strong{text-shadow:${light ? 'none' : `0 0 40px ${rgba(c.accent, 0.35)}`}}`,
    `.totem .tvb-sound{background:${rgba(c.bg, 0.92)}}`,
  ]
  // El logo es dorado sobre negro: en fondos claros (claro, amarillo) se pasa a un solo color oscuro para que se lea.
  if (light) lines.push(`.totem .tvb-logo,.totem .totem-logo,.totem .totem-bar-logo{filter:brightness(0) opacity(.85)}`)
  if (image) {
    lines.push(`.totem .totem-screen{background:linear-gradient(${rgba(c.bg, dim)},${rgba(c.bg, dim)}),url("${image}") center/cover no-repeat}`)
  } else if (settings.theme !== 'dark') {
    lines.push(`.totem .totem-screen{background:${c.bg}}`)
  }
  return lines.join('\n')
}

/**
 * Formato del punto de configuración automática (un JSON en una dirección https que se define
 * más adelante). Todo es opcional.
 */
export type TvManifest = {
  /** Dónde está el sistema: los TV nuevos se conectan solos a esta dirección. */
  server?: { url?: string; name?: string }
  /** Nueva versión de la app de Android TV: se descarga, se verifica y se instala sola. */
  app?: { versionCode: number; versionName?: string; apkUrl: string; sha256: string; notes?: string }
  /** Configuración que toman solas las pantallas con "seguir la configuración automática". */
  config?: Partial<TvSettings> & { version: string }
}

export function cleanManifest(raw: any): TvManifest | null {
  if (!raw || typeof raw !== 'object') return null
  const out: TvManifest = {}
  if (raw.server && typeof raw.server.url === 'string' && /^https?:\/\/\S+$/i.test(raw.server.url)) {
    out.server = { url: raw.server.url.replace(/\/+$/, ''), name: String(raw.server.name ?? '').slice(0, 80) }
  }
  const app = raw.app
  if (app && Number.isInteger(app.versionCode) && /^https:\/\/\S+$/i.test(String(app.apkUrl ?? '')) && /^[a-f0-9]{64}$/i.test(String(app.sha256 ?? ''))) {
    out.app = { versionCode: app.versionCode, versionName: String(app.versionName ?? '').slice(0, 40), apkUrl: app.apkUrl, sha256: app.sha256.toLowerCase(), notes: String(app.notes ?? '').slice(0, 500) }
  }
  if (raw.config && typeof raw.config === 'object' && typeof raw.config.version === 'string' && raw.config.version) {
    const fields = Object.fromEntries(Object.entries(raw.config).filter(([k]) => k !== 'name'))
    out.config = { ...fields, version: raw.config.version.slice(0, 60) } as TvManifest['config']
  }
  return out
}
