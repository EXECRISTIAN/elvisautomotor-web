// Paletas del sitio público. "noche" es la base de tokens.css (no pisa nada).
// Cada proyecto elige una en site.config.ts (theme.preset) y puede pisar variables
// sueltas con theme.overrides.

import type { ThemePreset } from './types'
import { site } from './index'

const PRESETS: Record<ThemePreset, Record<string, string>> = {
  noche: {},
  grafito: {
    '--sf-paper': 'oklch(0.22 0.01 255)',
    '--sf-paper-2': 'oklch(0.17 0.01 255)',
    '--sf-paper-3': 'oklch(0.27 0.012 255)',
    '--sf-paper-4': 'oklch(0.32 0.012 255)',
    '--sf-sign': 'oklch(0.14 0.01 255)',
    '--sf-sign-2': 'oklch(0.22 0.012 255)',
    '--sf-asphalt': 'oklch(0.14 0.01 255)',
    '--sf-accent': 'oklch(0.72 0.14 245)',
    '--sf-accent-hover': 'oklch(0.78 0.12 245)',
    '--sf-accent-soft': 'oklch(0.72 0.14 245 / 0.14)',
    '--sf-accent-fill': 'oklch(0.72 0.14 245)',
    '--sf-accent-fill-hover': 'oklch(0.78 0.12 245)',
    '--sf-accent-ink': 'oklch(0.14 0.01 255)',
    '--sf-gold-gradient': 'linear-gradient(135deg, oklch(0.8 0.12 240) 0%, oklch(0.68 0.15 250) 55%, oklch(0.76 0.12 235) 100%)',
    '--sf-focus': 'oklch(0.78 0.13 245)',
    '--sf-lane': 'oklch(0.72 0.14 245)',
  },
  claro: {
    '--sf-paper': 'oklch(0.985 0.003 85)',
    '--sf-paper-2': 'oklch(0.965 0.004 85)',
    '--sf-paper-3': 'oklch(0.93 0.005 85)',
    '--sf-paper-4': 'oklch(0.89 0.006 85)',
    '--sf-ink': 'oklch(0.2 0.01 260)',
    '--sf-ink-2': 'oklch(0.38 0.01 260)',
    '--sf-ink-3': 'oklch(0.5 0.01 260)',
    '--sf-rule': 'oklch(0 0 0 / 0.12)',
    '--sf-rule-strong': 'oklch(0 0 0 / 0.3)',
    '--sf-sign': 'oklch(0.995 0.002 85)',
    '--sf-sign-2': 'oklch(0.95 0.004 85)',
    '--sf-on-dark': 'oklch(0.2 0.01 260)',
    '--sf-on-dark-2': 'oklch(0.42 0.01 260)',
    '--sf-rule-dark': 'oklch(0 0 0 / 0.1)',
    '--sf-asphalt': 'oklch(0.2 0.02 260)',
    '--sf-accent': 'oklch(0.55 0.19 25)',
    '--sf-accent-hover': 'oklch(0.5 0.19 25)',
    '--sf-accent-soft': 'oklch(0.55 0.19 25 / 0.12)',
    '--sf-accent-fill': 'oklch(0.55 0.19 25)',
    '--sf-accent-fill-hover': 'oklch(0.5 0.19 25)',
    '--sf-accent-ink': 'oklch(0.99 0 0)',
    '--sf-gold-gradient': 'linear-gradient(135deg, oklch(0.6 0.19 30) 0%, oklch(0.52 0.2 22) 100%)',
    '--sf-focus': 'oklch(0.55 0.19 25)',
    '--sf-lane': 'oklch(0.55 0.19 25)',
    'color-scheme': 'light',
  },
}

/** Variables CSS para el contenedor .storefront (paleta elegida + overrides). */
export function storefrontThemeVars(): Record<string, string> {
  return { ...PRESETS[site.theme.preset], ...site.theme.overrides }
}

const PRESET_ACCENT_HEX: Record<ThemePreset, string> = { noche: '#C9A04A', grafito: '#4E9BEA', claro: '#D2362B' }
const PRESET_BACKGROUND_HEX: Record<ThemePreset, string> = { noche: '#0B0B0A', grafito: '#141821', claro: '#1C2230' }

/** Colores en hex para íconos generados (favicon, app del celular). */
export function brandColors() {
  const custom = site.theme.overrides['--sf-accent']
  return {
    accent: custom && custom.startsWith('#') ? custom : PRESET_ACCENT_HEX[site.theme.preset],
    background: PRESET_BACKGROUND_HEX[site.theme.preset],
  }
}
