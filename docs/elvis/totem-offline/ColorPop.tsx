// Selector de color propio. Se ubica solo donde hay lugar libre (abajo, arriba, a la derecha o a la izquierda
// de la fila) sin tapar el título, la descripción, el ejemplo ni el cuadrado de color. Si no entra en ningún
// lado, sube la fila y se achica para entrar. El del navegador siempre se abre abajo y no se puede mover.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Check, Pipette } from 'lucide-react'

type HSV = [number, number, number]
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
function hexToHsv(hex: string): HSV {
  const m = /^#?([0-9a-f]{6})/i.exec(hex)
  const n = m ? parseInt(m[1], 16) : 0
  const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b)
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, max ? d / max : 0, max]
}
function hsvToHex([h, s, v]: HSV) {
  const f = (n: number) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)) }
  return '#' + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')
}
/** Colores de la marca y básicos, para elegir con un toque. */
const QUICK = ['#ffe94a', '#fff459', '#c9a04a', '#141c2c', '#1d283d', '#5a6e95', '#f7f5f0', '#ffffff', '#000000', '#121212', '#2a2a2a', '#e83000', '#3ddc84', '#ff6b5a']
const GAP = 8

export function ColorPop({ value, onChange, onClose, anchor }: { value: string; onChange: (hex: string) => void; onClose: () => void; anchor: RefObject<HTMLElement | null> }) {
  const [hsv, setHsv] = useState<HSV>(() => hexToHsv(value))
  const [text, setText] = useState(value)
  const [pos, setPos] = useState<{ top: number; left: number; maxH?: number } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const tried = useRef(false)

  const set = (n: HSV) => { setHsv(n); const hex = hsvToHex(n); setText(hex); onChange(hex) }

  const place = useCallback(() => {
    const row = anchor.current, el = box.current
    if (!row || !el) return
    const r = row.getBoundingClientRect(), w = el.offsetWidth, h = el.scrollHeight
    const vw = window.innerWidth, vh = window.innerHeight
    const x = (l: number) => clamp(l, GAP, vw - w - GAP), y = (t: number) => clamp(t, GAP, vh - h - GAP)
    // En orden de preferencia: abajo, arriba, a la derecha, a la izquierda. Solo vale si entra entero.
    const spots = [
      { ok: r.bottom + GAP + h <= vh - GAP, top: r.bottom + GAP, left: x(r.right - w) },
      { ok: r.top - GAP - h >= GAP, top: r.top - GAP - h, left: x(r.right - w) },
      { ok: r.right + GAP + w <= vw - GAP, top: y(r.top), left: r.right + GAP },
      { ok: r.left - GAP - w >= GAP, top: y(r.top), left: r.left - GAP - w },
    ]
    const fit = spots.find((p) => p.ok)
    if (fit) { setPos({ top: fit.top, left: fit.left }); return }
    // No entra: primero sube la fila (así queda lugar abajo) y vuelve a medir.
    if (!tried.current) { tried.current = true; row.scrollIntoView({ block: 'start' }); requestAnimationFrame(place); return }
    // Pantalla muy chica: va donde haya más lugar, achicado (con desplazamiento adentro).
    const below = vh - r.bottom - GAP * 2, above = r.top - GAP * 2
    if (below >= above) setPos({ top: r.bottom + GAP, left: x(r.right - w), maxH: Math.max(160, below) })
    else setPos({ top: Math.max(GAP, r.top - GAP - Math.min(h, above)), left: x(r.right - w), maxH: Math.max(160, above) })
  }, [anchor])

  useLayoutEffect(() => { place() }, [place])
  useEffect(() => {
    const re = () => place()
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node) && !anchor.current?.contains(e.target as Node)) onClose() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); onClose() } }
    window.addEventListener('resize', re); window.addEventListener('scroll', re, true)
    document.addEventListener('pointerdown', out, true); document.addEventListener('keydown', esc, true)
    return () => { window.removeEventListener('resize', re); window.removeEventListener('scroll', re, true); document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', esc, true) }
  }, [place, onClose, anchor])

  const drag = (fn: (fx: number, fy: number) => void) => (e: React.PointerEvent<HTMLDivElement>) => {
    const t = e.currentTarget; t.setPointerCapture(e.pointerId)
    const go = (ev: PointerEvent | React.PointerEvent) => { const b = t.getBoundingClientRect(); fn(clamp((ev.clientX - b.left) / b.width, 0, 1), clamp((ev.clientY - b.top) / b.height, 0, 1)) }
    go(e)
    const move = (ev: PointerEvent) => go(ev)
    const up = () => { t.removeEventListener('pointermove', move); t.removeEventListener('pointerup', up) }
    t.addEventListener('pointermove', move); t.addEventListener('pointerup', up)
  }
  const eye = typeof window !== 'undefined' && 'EyeDropper' in window
  const hue = `hsl(${hsv[0]},100%,50%)`

  return (
    <div ref={box} className="cpop" role="dialog" aria-label="Elegir color" style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, maxHeight: pos?.maxH, visibility: pos ? 'visible' : 'hidden' }}>
      <div className="cpop-sv" style={{ background: `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,${hue})` }} onPointerDown={drag((fx, fy) => set([hsv[0], fx, 1 - fy]))}>
        <i style={{ left: `${hsv[1] * 100}%`, top: `${(1 - hsv[2]) * 100}%`, background: hsvToHex(hsv) }} />
      </div>
      <div className="cpop-hue" onPointerDown={drag((fx) => set([fx * 359.9, hsv[1], hsv[2]]))}><i style={{ left: `${(hsv[0] / 360) * 100}%`, background: hue }} /></div>
      <div className="cpop-quick">{QUICK.map((c) => <button key={c} aria-label={c} style={{ background: c }} onClick={() => { const n = hexToHsv(c); setHsv(n); setText(c); onChange(c) }} />)}</div>
      <div className="cpop-row">
        <input aria-label="Código del color" value={text} maxLength={7} onChange={(e) => { const v = e.target.value; setText(v); if (/^#[0-9a-f]{6}$/i.test(v)) { setHsv(hexToHsv(v)); onChange(v.toLowerCase()) } }} />
        {eye && <button className="cpop-eye" aria-label="Tomar un color de la pantalla" onClick={async () => { try { const r = await new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper().open(); const c = r.sRGBHex; setHsv(hexToHsv(c)); setText(c); onChange(c) } catch {} }}><Pipette /></button>}
        <button className="cpop-ok" onClick={onClose}><Check /> Listo</button>
      </div>
    </div>
  )
}
