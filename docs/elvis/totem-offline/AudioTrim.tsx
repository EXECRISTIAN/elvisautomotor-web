import { useEffect, useRef, useState } from 'react'
import { Check, Pause, Play } from 'lucide-react'
import { recordedSoundUrl } from '@/features/totem/sounds'

type Item = { key: string; label: string; own: boolean }

/**
 * Editar y recortar audio: se elige un sonido grabado, se marcan el Inicio y el Final arrastrando las dos
 * manijas sobre la forma de onda (o con − / +), se escucha el recorte y se guarda.
 * Lo recortado se guarda como WAV mono (22 kHz), con 10 ms de entrada y salida suaves para que no haga "clic".
 */
export function AudioTrim({ sounds, volume, onSave }: { sounds: Item[]; volume: number; onSave: (label: string, data: string, seconds: number, replace?: string) => void }) {
  const [pick, setPick] = useState('')
  const [buf, setBuf] = useState<AudioBuffer | null>(null)
  const [err, setErr] = useState('')
  const [a, setA] = useState(0)
  const [b, setB] = useState(0)
  const [pos, setPos] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [done, setDone] = useState('')
  const ctx = useRef<AudioContext | null>(null)
  const src = useRef<AudioBufferSourceNode | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<'a' | 'b' | null>(null)
  const item = sounds.find((x) => x.key === pick)

  useEffect(() => {
    stop(); setBuf(null); setErr(''); setDone('')
    if (!pick) return
    const url = recordedSoundUrl(pick)
    if (!url) { setErr('Ese sonido no se puede recortar.'); return }
    ctx.current ??= new AudioContext()
    let alive = true
    fetch(url).then((r) => r.arrayBuffer()).then((ab) => ctx.current!.decodeAudioData(ab)).then((d) => {
      if (!alive) return
      setBuf(d); setA(0); setB(d.duration); const it = sounds.find((x) => x.key === pick); setName(it?.own ? it.label : `${it?.label ?? 'Sonido'} (recortado)`)
    }).catch(() => alive && setErr('No se pudo abrir ese sonido.'))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick])

  // Forma de onda: zona elegida con el color del tema, lo que se corta en gris.
  useEffect(() => {
    const c = canvas.current
    if (!c || !buf) return
    const w = (c.width = c.clientWidth * 2), h = (c.height = c.clientHeight * 2)
    const g = c.getContext('2d')!
    const cs = getComputedStyle(c)
    const on = cs.getPropertyValue('--t-accent').trim() || cs.getPropertyValue('--t-neon').trim() || '#ffd400'
    const off = cs.getPropertyValue('--t-mute').trim() || '#888'
    const d = buf.getChannelData(0), per = Math.max(1, Math.floor(d.length / w))
    g.clearRect(0, 0, w, h)
    for (let x = 0; x < w; x++) {
      let mx = 0
      for (let i = x * per, e = Math.min(d.length, i + per); i < e; i += 4) mx = Math.max(mx, Math.abs(d[i]))
      const t = (x / w) * buf.duration
      g.fillStyle = t >= a && t <= b ? on : off
      g.globalAlpha = t >= a && t <= b ? 1 : 0.35
      const bh = Math.max(2, mx * h * 0.92)
      g.fillRect(x, (h - bh) / 2, 1, bh)
    }
    g.globalAlpha = 1
  }, [buf, a, b])

  useEffect(() => () => stop(), [])
  function stop() { try { src.current?.stop() } catch { /* ya terminó */ } src.current = null; setPos(null) }
  function play(from: number, to: number) {
    if (!buf || !ctx.current) return
    stop(); void ctx.current.resume()
    const s = ctx.current.createBufferSource(), gn = ctx.current.createGain()
    gn.gain.value = Math.min(1, volume)
    s.buffer = buf; s.connect(gn).connect(ctx.current.destination)
    const t0 = ctx.current.currentTime
    s.start(0, from, Math.max(0.05, to - from)); src.current = s
    const tick = () => { if (src.current !== s) return; const p = from + (ctx.current!.currentTime - t0); if (p >= to) { setPos(null); return } setPos(p); requestAnimationFrame(tick) }
    s.onended = () => { if (src.current === s) { src.current = null; setPos(null) } }
    requestAnimationFrame(tick)
  }
  // ▶ de la lista: escucha el sonido entero sin elegirlo.
  async function listen(key: string) {
    const url = recordedSoundUrl(key); if (!url) return
    ctx.current ??= new AudioContext(); stop(); void ctx.current.resume()
    try {
      const d = await ctx.current.decodeAudioData(await (await fetch(url)).arrayBuffer())
      const s = ctx.current.createBufferSource(), gn = ctx.current.createGain(); gn.gain.value = Math.min(1, volume)
      s.buffer = d; s.connect(gn).connect(ctx.current.destination); s.start(); src.current = s
    } catch { /* si no se puede leer, no suena */ }
  }
  const timeAt = (clientX: number) => { const r = canvas.current!.getBoundingClientRect(); return Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * (buf?.duration ?? 0) }
  const MIN = 0.2
  const setStart = (t: number) => setA(Math.max(0, Math.min(t, b - MIN)))
  const setEnd = (t: number) => setB(Math.min(buf?.duration ?? 0, Math.max(t, a + MIN)))
  function down(e: React.PointerEvent) {
    if (!buf) return
    const t = timeAt(e.clientX)
    drag.current = Math.abs(t - a) <= Math.abs(t - b) ? 'a' : 'b'
    ;(e.target as Element).setPointerCapture(e.pointerId)
    move(e)
  }
  function move(e: React.PointerEvent) { if (!drag.current) return; const t = timeAt(e.clientX); if (drag.current === 'a') setStart(t); else setEnd(t) }
  function up() { drag.current = null }

  function save(replace?: string) {
    if (!buf) return
    const data = toWav(buf, a, b)
    const label = name.trim() || 'Sonido recortado'
    onSave(label, data, Math.round((b - a) * 10) / 10, replace)
    setDone(replace ? 'Listo: se reemplazó el sonido.' : `Listo: "${label}" quedó en Sonidos propios y es el sonido de llamada.`)
  }

  const fmt = (t: number) => `${t.toFixed(1).replace('.', ',')} s`
  const pct = (t: number) => `${(t / (buf?.duration || 1)) * 100}%`
  return (
    <div className="trim">
      <h2>1. Elegí el sonido</h2>
      <p className="cfg-hint">Solo los sonidos grabados (autos, divertidos y los que subiste). Los tonos se generan en el momento y no se pueden recortar.</p>
      <div className="cfg-grid">
        {sounds.map((x) => (
          <div key={x.key} className={`cfg-pick${pick === x.key ? ' on' : ''}`}>
            <button className="cfg-pick-main" onClick={() => setPick(x.key)}>
              <span className="cfg-radio">{pick === x.key && <Check />}</span><span>{x.label}{x.own && <small>Sonido propio</small>}</span>
            </button>
            <button className="cfg-icon-btn" aria-label={`Escuchar ${x.label}`} onClick={() => listen(x.key)}><Play /></button>
          </div>
        ))}
      </div>
      {err && <p className="cfg-warn">{err}</p>}
      {pick && !buf && !err && <p className="cfg-hint">Abriendo…</p>}
      {buf && <>
        <h2>2. Marcá el inicio y el final</h2>
        <p className="cfg-hint">Arrastrá las dos manijas sobre el dibujo del sonido. Lo de color es lo que queda; lo gris se corta. Para ajustar fino, usá − y +: cada toque mueve una décima de segundo.</p>
        <div className="trim-wave" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <canvas ref={canvas} />
          <span className="trim-cut" style={{ left: 0, width: pct(a) }} />
          <span className="trim-cut" style={{ left: pct(b), right: 0 }} />
          <span className="trim-handle" style={{ left: pct(a) }}><i>Inicio</i></span>
          <span className="trim-handle end" style={{ left: pct(b) }}><i>Final</i></span>
          {pos !== null && <span className="trim-pos" style={{ left: pct(pos) }} />}
        </div>
        <div className="trim-steps">
          <Fine label="Inicio" value={a} fmt={fmt} set={setStart} />
          <Fine label="Final" value={b} fmt={fmt} set={setEnd} />
        </div>
        <p className="cfg-hint">Dura {fmt(b - a)} (el original dura {fmt(buf.duration)}). Para llamar a alguien, lo ideal es entre 1 y 5 segundos.</p>
        <h2>3. Escuchá y guardá</h2>
        <div className="trim-play">
          <button className="trim-btn" onClick={() => (pos !== null ? stop() : play(a, b))}>{pos !== null ? <Pause /> : <Play />} {pos !== null ? 'Detener' : 'Escuchar el recorte'}</button>
          <button className="trim-btn ghost" onClick={() => (pos !== null ? stop() : play(0, buf.duration))}><Play /> Escuchar el original</button>
        </div>
        <label className="cfg-field"><span>Nombre del sonido recortado<small>Cómo aparece en la lista de sonidos</small></span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <div className="trim-play">
          <button className="trim-btn" onClick={() => save()}><Check /> Guardar como sonido nuevo</button>
          {item?.own && <button className="trim-btn ghost" onClick={() => save(pick)}>Reemplazar "{item.label}"</button>}
        </div>
        {done && <p className="trim-ok">{done}</p>}
      </>}
    </div>
  )
}

function Fine({ label, value, fmt, set }: { label: string; value: number; fmt: (t: number) => string; set: (t: number) => void }) {
  return (
    <div className="cfg-stepper"><span><b>{label}</b></span>
      <div><button aria-label={`${label} antes`} onClick={() => set(Math.round((value - 0.1) * 10) / 10)}>−</button><output>{fmt(value)}</output><button aria-label={`${label} después`} onClick={() => set(Math.round((value + 0.1) * 10) / 10)}>+</button></div>
    </div>
  )
}

/** Recorta [a, b] segundos y lo devuelve como WAV mono 16 bits a 22 050 Hz (data: URI), con 10 ms de fundido. */
function toWav(buf: AudioBuffer, a: number, b: number): string {
  const rate = 22050, n = Math.max(1, Math.floor((b - a) * rate))
  const chans = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i))
  const fade = Math.floor(rate * 0.01)
  const out = new DataView(new ArrayBuffer(44 + n * 2))
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)) }
  str(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ')
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, rate, true)
  out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 2, true)
  for (let i = 0; i < n; i++) {
    const at = (a + i / rate) * buf.sampleRate, j = Math.floor(at), f = at - j
    let v = 0
    for (const c of chans) v += (c[j] ?? 0) * (1 - f) + (c[j + 1] ?? 0) * f
    v /= chans.length
    const env = Math.min(1, i / fade, (n - 1 - i) / fade)
    out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v * env)) * 32767, true)
  }
  let bin = ''
  const bytes = new Uint8Array(out.buffer)
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return 'data:audio/wav;base64,' + btoa(bin)
}
