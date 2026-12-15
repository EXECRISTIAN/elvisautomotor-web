// Control remoto de la tele (y teclado): las flechas mueven el foco al botón más cercano en esa dirección,
// OK/Enter lo toca y "Atrás" vuelve un paso. Con mouse o pantalla táctil no cambia nada.
import { loadSettings, revealMs } from './settings'

const FOCUSABLE = 'button:not(:disabled),a[href],input:not([type=hidden]):not([type=file]),select,textarea,label.cfg-pick,label.cfg-img,label.cfg-file,[tabindex]:not([tabindex="-1"])'
const DIRS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }

function visible(el: Element) {
  const r = el.getBoundingClientRect()
  if (r.width < 2 || r.height < 2) return false
  const st = getComputedStyle(el)
  return st.visibility !== 'hidden' && st.display !== 'none' && !el.closest('[aria-hidden="true"]')
}
/** Si hay una ventana encima (confirmación, contraseña), el foco no sale de ella. */
function scope(): ParentNode {
  return document.querySelector('.cfg-modal,.sec-modal,.off-lock-over') ?? document
}
function candidates() {
  return [...scope().querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible)
}

function move(dx: number, dy: number) {
  const list = candidates()
  const cur = document.activeElement as HTMLElement | null
  if (!cur || cur === document.body || !list.includes(cur)) {
    const first = list.find((e) => e.matches('.totem-tap,.totem-welcome,.off-next,.cfg-tabs button.on')) ?? list.find((e) => !e.closest('.off-nav')) ?? list[0]
    first?.focus(); first?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    return
  }
  const a = cur.getBoundingClientRect(); const ax = a.left + a.width / 2, ay = a.top + a.height / 2
  let best: HTMLElement | null = null, bestScore = Infinity
  for (const el of list) {
    if (el === cur || el.contains(cur) || cur.contains(el)) continue
    const b = el.getBoundingClientRect(); const bx = b.left + b.width / 2, by = b.top + b.height / 2
    const along = (bx - ax) * dx + (by - ay) * dy
    if (along <= 4) continue
    const across = Math.abs((bx - ax) * dy) + Math.abs((by - ay) * dx)
    const score = along + across * 2.2
    if (score < bestScore) { bestScore = score; best = el }
  }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }
}

/** Botón "Atrás" del control (lo llama la app de Android). Devuelve true si hizo algo. */
function back(): boolean {
  const modal = document.querySelector('.cfg-modal,.off-lock-over')
  const pick = (sel: string, texts: string[]) => [...(modal ?? document).querySelectorAll<HTMLElement>(sel)].find((b) => visible(b) && texts.some((t) => b.textContent?.trim().startsWith(t)))
  const btn = pick('button', ['Cancelar', 'Volver', 'Cerrar'])
  if (btn) { btn.click(); return true }
  const nav = document.querySelector<HTMLElement>('.off-nav.open button')
  if (nav) { nav.click(); return true }
  if (location.hash && location.hash !== '#totem') { location.hash = 'totem'; return true }
  return false
}

export function installRemote() {
  ;(window as any).__elvisBack = back
  let held = 0
  window.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement
    const typing = t.matches?.('input:not([type=checkbox]):not([type=radio]),textarea,select')
    const d = DIRS[e.key]
    if (d) {
      // En un campo de texto, izquierda/derecha mueven el cursor; arriba/abajo salen del campo.
      if (typing && d[0] !== 0) return
      e.preventDefault(); move(d[0], d[1]); return
    }
    if (e.key === 'Enter' && !typing) {
      // OK mantenido (5 a 30 s, según Configuraciones): muestra el botón del menú oculto (igual que mantener apretada la esquina).
      if (e.repeat) { if (!held) held = Date.now(); else if (Date.now() - held > revealMs(loadSettings())) { held = 0; window.dispatchEvent(new Event('elvis-reveal-menu')) } return }
      held = 0
      if (t.matches?.('label')) { e.preventDefault(); t.click() }
    }
    if (e.key === 'Escape' || e.key === 'BrowserBack' || e.key === 'GoBack') { if (back()) e.preventDefault() }
    if (e.key === 'ContextMenu' || e.key === 'F1') window.dispatchEvent(new Event('elvis-reveal-menu'))
  })
  window.addEventListener('keyup', (e) => { if (e.key === 'Enter') held = 0 })
}
