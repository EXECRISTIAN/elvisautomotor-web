// Sonidos de llamado de la pantalla de turnos. Se generan en el navegador (Web Audio), así que no
// hace falta subir archivos; también se puede usar un sonido propio desde una dirección https.

export const CALL_SOUNDS = [
  { value: 'chime', label: 'Campanita (dos tonos)' },
  { value: 'ding-dong', label: 'Ding-dong' },
  { value: 'bell', label: 'Campana de recepción' },
  { value: 'airport', label: 'Aeropuerto (cuatro notas)' },
  { value: 'soft', label: 'Suave (una nota)' },
  { value: 'marimba', label: 'Marimba (tres notas)' },
  { value: 'triple', label: 'Triple aviso' },
  { value: 'rise', label: 'Subida (cinco notas)' },
  { value: 'gong', label: 'Gong grave' },
  { value: 'car-horn', label: 'Bocina de auto' },
  { value: 'car-horn-double', label: 'Doble bocinazo' },
  { value: 'car-engine', label: 'Motor acelerando' },
  { value: 'car-blinker', label: 'Guiño (tic-tac)' },
  { value: 'car-lock', label: 'Alarma: cierre del auto' },
  { value: 'custom', label: 'Sonido propio (dirección de un MP3)' },
  { value: 'none', label: 'Sin sonido (solo voz)' },
] as const

export type CallSound = (typeof CALL_SOUNDS)[number]['value']

export function cleanCallSound(value: unknown): CallSound {
  return (CALL_SOUNDS.find((s) => s.value === value)?.value ?? 'chime') as CallSound
}

/** `to`: frecuencia final (la nota se desliza, como un motor que acelera). */
type Note = { freq: number; at: number; len: number; type?: OscillatorType; harmonics?: number[]; to?: number; gain?: number }

const PATTERNS: Record<string, Note[]> = {
  chime: [{ freq: 880, at: 0, len: 0.6 }, { freq: 660, at: 0.32, len: 0.7 }],
  'ding-dong': [{ freq: 659, at: 0, len: 0.9 }, { freq: 523, at: 0.45, len: 1.2 }],
  bell: [{ freq: 1318, at: 0, len: 1.4, harmonics: [2.01, 3.02] }],
  airport: [{ freq: 523, at: 0, len: 0.5 }, { freq: 659, at: 0.22, len: 0.5 }, { freq: 784, at: 0.44, len: 0.5 }, { freq: 1046, at: 0.66, len: 0.9 }],
  soft: [{ freq: 587, at: 0, len: 1.1, type: 'triangle' }],
  marimba: [{ freq: 784, at: 0, len: 0.35, type: 'triangle' }, { freq: 988, at: 0.18, len: 0.35, type: 'triangle' }, { freq: 1175, at: 0.36, len: 0.7, type: 'triangle' }],
  triple: [{ freq: 1047, at: 0, len: 0.18 }, { freq: 1047, at: 0.25, len: 0.18 }, { freq: 1047, at: 0.5, len: 0.4 }],
  rise: [{ freq: 440, at: 0, len: 0.3 }, { freq: 554, at: 0.14, len: 0.3 }, { freq: 659, at: 0.28, len: 0.3 }, { freq: 880, at: 0.42, len: 0.3 }, { freq: 1109, at: 0.56, len: 0.8 }],
  gong: [{ freq: 196, at: 0, len: 2.2, harmonics: [2.4, 3.9] }],
  // Sonidos de autos, sintetizados: la bocina son dos notas cuadradas juntas (como un claxon real).
  'car-horn': [{ freq: 415, at: 0, len: 0.75, type: 'square', harmonics: [1.26], gain: 0.5 }],
  'car-horn-double': [{ freq: 415, at: 0, len: 0.22, type: 'square', harmonics: [1.26], gain: 0.5 }, { freq: 415, at: 0.32, len: 0.5, type: 'square', harmonics: [1.26], gain: 0.5 }],
  'car-engine': [{ freq: 55, to: 150, at: 0, len: 1.1, type: 'sawtooth', harmonics: [2, 3], gain: 0.7 }, { freq: 150, to: 95, at: 1.05, len: 0.6, type: 'sawtooth', harmonics: [2, 3], gain: 0.6 }],
  'car-blinker': [0, 0.38, 0.76, 1.14].flatMap((at) => [{ freq: 2600, at, len: 0.04, type: 'square' as OscillatorType, gain: 0.35 }, { freq: 1800, at: at + 0.19, len: 0.04, type: 'square' as OscillatorType, gain: 0.3 }]),
  'car-lock': [{ freq: 2200, at: 0, len: 0.09, type: 'square', gain: 0.4 }, { freq: 2200, at: 0.16, len: 0.09, type: 'square', gain: 0.4 }],
}

/** Toca un sonido de la lista. Devuelve cuántos segundos dura, para encadenar la voz después. */
export function playCallSound(ctx: AudioContext, sound: string, volume = 0.8): number {
  const notes = PATTERNS[sound]
  if (!notes) return 0
  const peak = Math.max(0.02, Math.min(1, volume)) * 0.45
  const start = ctx.currentTime + 0.03
  let end = 0
  for (const note of notes) {
    for (const [index, ratio] of [1, ...(note.harmonics ?? [])].entries()) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = note.type ?? 'sine'
      osc.frequency.setValueAtTime(note.freq * ratio, start + note.at)
      if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to * ratio, start + note.at + note.len)
      const level = (peak * (note.gain ?? 1)) / (index + 1)
      gain.gain.setValueAtTime(0.0001, start + note.at)
      gain.gain.exponentialRampToValueAtTime(level, start + note.at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + note.at + note.len)
      osc.connect(gain).connect(ctx.destination)
      osc.start(start + note.at)
      osc.stop(start + note.at + note.len + 0.05)
    }
    end = Math.max(end, note.at + note.len)
  }
  return end
}

/** Reproduce un archivo de audio y espera a que termine (o falle). */
export function playAudioUrl(url: string, volume = 0.8) {
  return new Promise<void>((resolve) => {
    const audio = new Audio(url)
    audio.volume = Math.max(0, Math.min(1, volume))
    audio.onended = () => resolve()
    audio.onerror = () => resolve()
    audio.play().catch(() => resolve())
  })
}
