// Configuraciones de la versión offline: se guardan en este navegador (localStorage).
import { TOTEM_REASONS } from '@/features/totem/options'
import type { TotemLayout } from '@/features/totem/TotemScreen'

export type Theme = { key: string; label: string; vars: Record<string, string> }
export const THEMES: Theme[] = [
  { key: 'elvis', label: 'Elvis noche (original)', vars: {} },
  { key: 'fuego', label: 'Fuego', vars: { '--t-bg': '#0d0302', '--t-panel': '#1b0806', '--t-panel-2': '#260c08', '--t-line': '#3a1610', '--t-neon': '#ff7a3d', '--t-fire': '#ff3b1f' } },
  { key: 'grafito', label: 'Grafito', vars: { '--t-bg': '#16181c', '--t-panel': '#20232a', '--t-panel-2': '#2a2e37', '--t-line': '#353a45', '--t-neon': '#e9eef7', '--t-fire': '#8aa4ff', '--t-mute': '#a3abb9' } },
  { key: 'azul', label: 'Azul agencia', vars: { '--t-bg': '#050b18', '--t-panel': '#0c1730', '--t-panel-2': '#13213f', '--t-line': '#1f3260', '--t-neon': '#5cc8ff', '--t-fire': '#2f6bff', '--t-mute': '#93a5c6' } },
  { key: 'verde', label: 'Verde', vars: { '--t-bg': '#04100a', '--t-panel': '#0b1d13', '--t-panel-2': '#11281b', '--t-line': '#1d3d2a', '--t-neon': '#6dffa8', '--t-fire': '#17b26a', '--t-mute': '#94b3a1' } },
  { key: 'dorado', label: 'Dorado elegante', vars: { '--t-bg': '#0b0906', '--t-panel': '#17130c', '--t-panel-2': '#211b11', '--t-line': '#3a2f1c', '--t-neon': '#e8c46a', '--t-fire': '#b8862b', '--t-mute': '#b3a68c' } },
  { key: 'claro', label: 'Claro (de día)', vars: { '--t-bg': '#f4f2ee', '--t-panel': '#ffffff', '--t-panel-2': '#ebe7e0', '--t-line': '#d6d0c6', '--t-ink': '#16130f', '--t-mute': '#6b655b', '--t-neon': '#c22800', '--t-fire': '#e83000' } },
  { key: 'contraste', label: 'Alto contraste', vars: { '--t-bg': '#000000', '--t-panel': '#000000', '--t-panel-2': '#111111', '--t-line': '#ffffff', '--t-ink': '#ffffff', '--t-mute': '#e6e6e6', '--t-neon': '#ffff00', '--t-fire': '#ff9900' } },
]

export type Settings = {
  idleSeconds: number; sound: boolean; callSound: string; volume: number; repeat: number; theme: string
  welcomeTitle: string; welcomeSubtitle: string; thankYouMessage: string
  screens: { identify: boolean; dni: boolean; phone: boolean; name: boolean; vehicle: boolean; groups: boolean }
  layout: TotemLayout
}

const ICON_OF: Record<string, string> = { 'buy-new': 'nuevo', 'buy-used': 'auto', 'sell-used': 'dinero', 'plan-canje': 'canje', 'trade-new': 'cambio', financing: 'banco', pickup: 'llave', appointment: 'agenda', paperwork: 'papeles', other: 'consulta' }
export function defaultSettings(): Settings {
  return {
    idleSeconds: 45, sound: true, callSound: 'chime', volume: 80, repeat: 1, theme: 'elvis',
    welcomeTitle: 'Bienvenido a Elvis Automotores', welcomeSubtitle: 'Tocá la pantalla para avisarnos que llegaste', thankYouMessage: 'En breve un asesor te atiende. ¡Gracias por venir!',
    screens: { identify: true, dni: true, phone: true, name: true, vehicle: true, groups: true },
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
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) return { ...d, ...s, screens: { ...d.screens, ...s.screens }, layout: s.layout ?? d.layout } } catch {}
  return d
}
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch {} window.dispatchEvent(new Event('elvis-settings')) }
export function themeVars(key: string) { return THEMES.find((t) => t.key === key)?.vars ?? {} }
