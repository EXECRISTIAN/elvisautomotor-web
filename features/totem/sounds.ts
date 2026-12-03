// Sonidos de llamado de la pantalla de turnos. Se generan en el navegador (Web Audio), así que no
// hace falta subir archivos; también se puede usar un sonido propio desde una dirección https.

export const CALL_SOUNDS = [
  { value: 'chime', label: 'Campanita (dos tonos)' },
  { value: 'ding-dong', label: 'Ding-dong' },
  { value: 'bell', label: 'Campana de recepción' },
  { value: 'airport', label: 'Aeropuerto (cuatro notas)' },
  { value: 'soft', label: 'Suave (una nota)' },
  { value: 'custom', label: 'Sonido propio (dirección de un MP3)' },
  { value: 'none', label: 'Sin sonido (solo voz)' },
] as const

export type CallSound = (typeof CALL_SOUNDS)[number]['value']

export function cleanCallSound(value: unknown): CallSound {
  return (CALL_SOUNDS.find((s) => s.value === value)?.value ?? 'chime') as CallSound
}

type Note = { freq: number; at: number; len: number; type?: OscillatorType; harmonics?: number[] }

const PATTERNS: Record<string, Note[]> = {
  chime: [{ freq: 880, at: 0, len: 0.6 }, { freq: 660, at: 0.32, len: 0.7 }],
  'ding-dong': [{ freq: 659, at: 0, len: 0.9 }, { freq: 523, at: 0.45, len: 1.2 }],
  bell: [{ freq: 1318, at: 0, len: 1.4, harmonics: [2.01, 3.02] }],
  airport: [{ freq: 523, at: 0, len: 0.5 }, { freq: 659, at: 0.22, len: 0.5 }, { freq: 784, at: 0.44, len: 0.5 }, { freq: 1046, at: 0.66, len: 0.9 }],
  soft: [{ freq: 587, at: 0, len: 1.1, type: 'triangle' }],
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
      osc.frequency.value = note.freq * ratio
      const level = peak / (index + 1)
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
