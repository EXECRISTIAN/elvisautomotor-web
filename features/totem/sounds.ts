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
  { value: 'auto-arranque', label: 'Auto arrancando (grabación real)' },
  { value: 'auto-arranque-clasico', label: 'Auto clásico arrancando (grabación real)' },
  { value: 'auto-arranque-acelera', label: 'Auto arranca y acelera, 10 s (grabación real)' },
  { value: 'auto-pasando', label: 'Auto que pasa (grabación real)' },
  { value: 'auto-bocina', label: 'Bocina (grabación real)' },
  { value: 'auto-doble-bocina', label: 'Doble bocina (grabación real)' },
  { value: 'auto-cierre', label: 'Alarma: apertura con la llave (grabación real)' },
  { value: 'broma-freezer', label: '¡Ya basta, Freezer!' },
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
}

/** Grabaciones reales (en public/sounds/totem). La versión offline las trae dentro del HTML. */
/** Duración en segundos de cada grabación (para encadenar la voz después). */
const RECORDED_SECONDS: Record<string, number> = { 'auto-arranque': 3.2, 'auto-arranque-clasico': 4.3, 'auto-arranque-acelera': 10.2, 'auto-pasando': 4.2, 'auto-bocina': 1.8, 'auto-doble-bocina': 1.2, 'auto-cierre': 0.7, 'broma-freezer': 2.9 }
export const RECORDED_SOUNDS = Object.keys(RECORDED_SECONDS)
export function recordedSoundUrl(sound: string): string | null {
  const embedded = typeof window !== 'undefined' ? (window as any).__TOTEM_SOUNDS__?.[sound] : undefined
  // Sonidos propios (cargados desde Configuraciones en la versión offline): solo existen embebidos.
  if (!RECORDED_SOUNDS.includes(sound)) return sound.startsWith('propio-') && embedded ? embedded : null
  return embedded || `/sounds/totem/${sound}.mp3`
}

const decoded = new Map<string, Promise<AudioBuffer>>()
function loadRecorded(ctx: AudioContext, sound: string, url: string) {
  let p = decoded.get(sound)
  if (!p) {
    const bytes = url.startsWith('data:')
      ? Promise.resolve(Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer)
      : fetch(url).then((r) => r.arrayBuffer())
    p = bytes.then((b) => ctx.decodeAudioData(b))
    p.catch(() => decoded.delete(sound))
    decoded.set(sound, p)
  }
  return p
}
/** Salida del sonido. Con volumen mayor a 1 (amplificado) pasa por un limitador para que suba fuerte sin distorsionar. */
function output(ctx: AudioContext, volume: number): AudioNode {
  if (volume <= 1) return ctx.destination
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20
  limiter.attack.value = 0.002; limiter.release.value = 0.12
  limiter.connect(ctx.destination)
  return limiter
}
const clampVolume = (v: number) => Math.max(0.02, Math.min(4, v))
async function playRecorded(ctx: AudioContext, sound: string, url: string, volume: number) {
  try {
    if (ctx.state === 'suspended') await ctx.resume()
    const buffer = await loadRecorded(ctx, sound, url)
    const src = ctx.createBufferSource()
    const gain = ctx.createGain()
    gain.gain.value = clampVolume(volume)
    src.buffer = buffer
    src.connect(gain).connect(output(ctx, volume))
    src.start()
  } catch {
    // Si la grabación no se pudo cargar (archivo incompleto, sin conexión), el llamado igual suena: campanita.
    playCallSound(ctx, 'chime', volume)
  }
}

/** Toca un sonido de la lista. Devuelve cuántos segundos dura, para encadenar la voz después. */
export function playCallSound(ctx: AudioContext, sound: string, volume = 0.8): number {
  const recorded = recordedSoundUrl(sound)
  if (recorded) {
    // Por el mismo AudioContext que los sonidos sintetizados (no lo frena la política de reproducción automática).
    void playRecorded(ctx, sound, recorded, volume)
    return RECORDED_SECONDS[sound] ?? (window as any).__TOTEM_SOUND_SECONDS__?.[sound] ?? 2
  }
  const notes = PATTERNS[sound]
  if (!notes) return 0
  const peak = clampVolume(volume) * 0.45
  const out = output(ctx, volume)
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
      osc.connect(gain).connect(out)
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
