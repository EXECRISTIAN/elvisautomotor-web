// Frases del llamado (pantalla de turnos y voz). Compartido entre el servidor y el panel.
//
// Plantillas con variables entre llaves y partes opcionales entre corchetes: una parte entre
// corchetes desaparece entera si alguna variable de adentro está vacía. Ejemplo:
//   "Turno {codigo}.[ {nombre},] acercate a {lugar}.[ {indicaciones}]"

export const ANNOUNCE_VARIABLES = [
  { key: 'codigo', label: 'Código de turno', example: 'PC-004' },
  { key: 'nombre', label: 'Nombre (solo si se permite mostrar nombres)', example: 'Marta G.' },
  { key: 'asesor', label: 'Asesor que llama', example: 'Juan' },
  { key: 'lugar', label: 'Lugar (box, escritorio, oficina…)', example: 'Box 3' },
  { key: 'indicaciones', label: 'Cómo llegar (si el lugar lo tiene activado)', example: 'Al fondo, a la derecha del 0 km en exhibición.' },
  { key: 'motivo', label: 'Motivo de la visita', example: 'Plan canje' },
] as const

export type AnnounceVars = Partial<Record<(typeof ANNOUNCE_VARIABLES)[number]['key'], string>>

export const DEFAULT_SCREEN_TEMPLATE = '[Acercate a {lugar}.][ Te atiende {asesor}.]'
export const DEFAULT_VOICE_TEMPLATE = 'Turno {codigo}.[ {nombre},] [por favor, acercate a {lugar}.][ {indicaciones}]'
export const DEFAULT_SCREEN_FALLBACK = 'Acercate, por favor'

function fill(text: string, vars: AnnounceVars) {
  return text.replace(/\{(\w+)\}/g, (_m, key: string) => String((vars as Record<string, string | undefined>)[key] ?? '').trim())
}

/** Arma la frase: completa las variables y quita las partes opcionales que quedaron sin datos. */
export function renderAnnouncement(template: string, vars: AnnounceVars) {
  const withOptional = template.replace(/\[([^\]]*)\]/g, (_m, part: string) => {
    const keys = [...part.matchAll(/\{(\w+)\}/g)].map((m) => m[1])
    return keys.every((k) => String((vars as Record<string, string | undefined>)[k] ?? '').trim()) ? part : ''
  })
  return fill(withOptional, vars)
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\.(\s*\.)+/g, '.')
    .replace(/([,.;:])(?=[^\s\d,.;:!?])/g, '$1 ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,.;:]+/, '')
    .trim()
    // Mayúscula al empezar cada oración ("Turno A 0 0 5. Por favor…").
    .replace(/(^|[.!?]\s+)(\p{Ll})/gu, (_m, pre: string, ch: string) => pre + ch.toUpperCase())
}

/** "PC-004" → "P C 0 0 4": letras y números de a uno, para que la voz no lo lea como palabra. */
export function spokenCode(code: string) {
  return code.replace(/[^A-Z0-9]/gi, '').toUpperCase().split('').join(' ')
}

export const SAMPLE_ANNOUNCE_VARS: AnnounceVars = Object.fromEntries(ANNOUNCE_VARIABLES.map((v) => [v.key, v.example]))
