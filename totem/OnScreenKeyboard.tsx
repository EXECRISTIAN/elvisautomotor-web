import { useEffect, useRef, useState } from 'react'
import { ArrowBigUp, Check, Delete, Keyboard as KeyboardIcon } from 'lucide-react'
import { loadSettings } from './settings'

// Teclado en pantalla para Configuraciones y Recepción: aparece al tocar cualquier campo de texto,
// así el tótem se configura aunque no tenga teclado conectado. Escribe en el campo como si fuera
// un teclado de verdad (React se entera del cambio) y no deja que salga el teclado del sistema encima.

export type KeyboardMode = 'auto' | 'always' | 'never'

const LETTERS = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM']
const NUMBERS = ['1234567890']
const SYMBOLS = ['.', ',', '-', ':', '/', '@', '¡', '!', '¿', '?', '(', ')']
const NUMPAD = ['123', '456', '789']

const TEXT_INPUT = 'input:not([type]),input[type=text],input[type=search],input[type=url],input[type=email],input[type=tel],input[type=number],textarea'

/** ¿Hay que mostrarlo? En automático: solo en pantallas táctiles (en una PC con teclado no molesta). */
/** Encendido a mano con el botón del teclado (por si no detecta la pantalla táctil). Dura hasta cerrar el programa. */
export function keyboardForced() { try { return sessionStorage.getItem('elvis-osk') === '1' } catch { return false } }
export function toggleKeyboard() {
  const on = !keyboardForced()
  try { if (on) sessionStorage.setItem('elvis-osk', '1'); else sessionStorage.removeItem('elvis-osk') } catch {}
  window.dispatchEvent(new Event('elvis-osk'))
  return on
}

/** Botón para encender o apagar el teclado en pantalla a mano. */
export function KeyboardButton() {
  const [on, setOn] = useState(keyboardWanted())
  useEffect(() => { const r = () => setOn(keyboardWanted()); window.addEventListener('elvis-osk', r); window.addEventListener('elvis-settings', r); return () => { window.removeEventListener('elvis-osk', r); window.removeEventListener('elvis-settings', r) } }, [])
  return (
    <button type="button" className={'osk-toggle' + (on ? ' on' : '')} aria-pressed={on} title={on ? 'Teclado en pantalla activado: tocá un campo para escribir' : 'Activar el teclado en pantalla'}
      onPointerDown={(e) => e.preventDefault()} onClick={() => { toggleKeyboard() }}>
      <KeyboardIcon aria-hidden /><span>{on ? 'Teclado activado' : 'Teclado'}</span>
    </button>
  )
}

export function keyboardWanted(mode: KeyboardMode = loadSettings().keyboard ?? 'auto') {
  if (keyboardForced()) return true
  if (mode === 'never') return false
  if (mode === 'always') return true
  return matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0
}

/** Escribe en el campo como lo haría el teclado (así React y el resto de la página lo ven). */
function setValue(el: HTMLInputElement | HTMLTextAreaElement, v: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

export function OnScreenKeyboard() {
  const [field, setField] = useState<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const [shift, setShift] = useState(true)
  const [syms, setSyms] = useState(false)
  const prevMode = useRef<string | null>(null)

  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      const t = e.target as HTMLElement
      if (!(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) || !t.matches(TEXT_INPUT) || t.readOnly || t.disabled) return
      if (t.closest('.totem-screen,.pin,.off-osk')) return // el tótem y la contraseña ya tienen sus teclas
      if (!keyboardWanted()) return
      // Que no aparezca también el teclado del sistema.
      prevMode.current = t.getAttribute('inputmode')
      t.dataset.oskMode = prevMode.current ?? ''
      t.setAttribute('inputmode', 'none')
      setField(t); setShift(t.value === ''); setSyms(false)
    }
    const onBlur = (e: FocusEvent) => {
      const t = e.target as HTMLElement
      if (t.dataset.oskMode !== undefined) {
        if (t.dataset.oskMode) t.setAttribute('inputmode', t.dataset.oskMode); else t.removeAttribute('inputmode')
        delete t.dataset.oskMode
      }
      // Si el foco pasó a otro campo, onFocus ya lo tomó; si no, se cierra.
      setTimeout(() => { if (!document.activeElement?.matches?.(TEXT_INPUT)) setField(null) }, 0)
    }
    const onToggle = () => {
      if (!keyboardWanted()) { (document.activeElement as HTMLElement | null)?.blur?.(); setField(null); return }
      const a = document.activeElement
      const first = a?.matches?.(TEXT_INPUT) ? (a as HTMLInputElement) : document.querySelector<HTMLInputElement>('.cfg-body ' + TEXT_INPUT.split(',').join(',.cfg-body ') + ',.off-rec ' + TEXT_INPUT.split(',').join(',.off-rec '))
      if (first) { first.blur(); first.focus() }
    }
    document.addEventListener('focusin', onFocus); document.addEventListener('focusout', onBlur); window.addEventListener('elvis-osk', onToggle)
    return () => { document.removeEventListener('focusin', onFocus); document.removeEventListener('focusout', onBlur); window.removeEventListener('elvis-osk', onToggle) }
  }, [])

  useEffect(() => { document.documentElement.classList.toggle('osk-open', !!field) }, [field])
  // El campo (y su botón, ej. "Conectar") siempre queda a la vista, arriba del teclado.
  useEffect(() => {
    if (!field) return
    const fix = () => {
      const kb = document.querySelector('.off-osk')?.getBoundingClientRect(); if (!kb) return
      const box = (field.closest('.net-manual,.off-place-row,.cfg-field,label') ?? field).getBoundingClientRect()
      const over = box.bottom + 16 - kb.top
      if (over <= 0 && box.top >= 0) return
      let el: HTMLElement | null = field.parentElement
      while (el && !(el.scrollHeight > el.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(el).overflowY))) el = el.parentElement
      const by = box.top < 0 ? box.top - 16 : over
      if (el) el.scrollBy({ top: by, behavior: 'smooth' }); else window.scrollBy({ top: by, behavior: 'smooth' })
    }
    const t = setTimeout(fix, 60)
    return () => clearTimeout(t)
  }, [field])

  if (!field) return null
  const numeric = /^(decimal|numeric|tel)$/.test(field.dataset.oskMode ?? '') || field.type === 'number' || field.type === 'tel'

  const insert = (s: string) => {
    const el = field; const a = el.selectionStart ?? el.value.length; const b = el.selectionEnd ?? el.value.length
    const max = el.maxLength > 0 ? el.maxLength : Infinity
    const v = (el.value.slice(0, a) + s + el.value.slice(b)).slice(0, max)
    setValue(el, v)
    const pos = Math.min(a + s.length, v.length)
    try { el.setSelectionRange(pos, pos) } catch {}
    if (shift && s !== ' ') setShift(false)
    if (s === ' ' && /[.!?]\s?$/.test(el.value.slice(0, pos - 1))) setShift(true)
  }
  const back = () => {
    const el = field; const a = el.selectionStart ?? el.value.length; const b = el.selectionEnd ?? el.value.length
    if (a === 0 && b === 0) return
    const from = a === b ? a - 1 : a
    setValue(el, el.value.slice(0, from) + el.value.slice(b))
    try { el.setSelectionRange(from, from) } catch {}
    if (from === 0) setShift(true)
  }
  const done = () => {
    // Enter: lo mismo que apretar Enter en un teclado (ej. "Conectar", agregar un lugar), y cierra.
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    field.blur(); setField(null)
  }
  // Las teclas no le sacan el foco al campo.
  const keep = (e: React.PointerEvent | React.MouseEvent) => e.preventDefault()
  const K = ({ label, onPress, className = '', aria }: { label: React.ReactNode; onPress: () => void; className?: string; aria?: string }) => (
    <button type="button" className={'osk-key ' + className} aria-label={aria} onPointerDown={keep} onMouseDown={keep} onClick={onPress}>{label}</button>
  )

  return (
    <div className="off-osk" role="group" aria-label="Teclado en pantalla" onPointerDown={keep}>
      {numeric ? (
        <div className="osk-pad">
          {NUMPAD.map((r) => <div key={r} className="osk-row">{r.split('').map((c) => <K key={c} label={c} onPress={() => insert(c)} />)}</div>)}
          <div className="osk-row">
            <K label="." onPress={() => insert('.')} />
            <K label="0" onPress={() => insert('0')} />
            <K label=":" onPress={() => insert(':')} />
          </div>
          <div className="osk-row">
            <K label={<Delete />} aria="Borrar" className="osk-wide" onPress={back} />
            <K label={<><Check /> Listo</>} className="osk-wide osk-ok" onPress={done} />
          </div>
        </div>
      ) : (
        <div className="osk-text">
          {(syms ? [SYMBOLS.slice(0, 6).join(''), SYMBOLS.slice(6).join('')] : [...NUMBERS, ...LETTERS]).map((r, i) => (
            <div key={i} className="osk-row">
              {i === (syms ? -1 : 3) && <K label={<ArrowBigUp />} aria="Mayúscula" className={'osk-shift' + (shift ? ' on' : '')} onPress={() => setShift(!shift)} />}
              {r.split('').map((c) => { const ch = /[A-ZÑ]/.test(c) && !shift ? c.toLowerCase() : c; return <K key={c} label={ch} onPress={() => insert(ch)} /> })}
              {i === (syms ? -1 : 3) && <K label={<Delete />} aria="Borrar" className="osk-del" onPress={back} />}
            </div>
          ))}
          <div className="osk-row">
            <K label={syms ? 'ABC' : '.,?!'} className="osk-mode" onPress={() => setSyms(!syms)} />
            <K label="Espacio" className="osk-space" onPress={() => insert(' ')} />
            {syms && <K label={<Delete />} aria="Borrar" className="osk-del" onPress={back} />}
            <K label={<><Check /> Listo</>} className="osk-ok" onPress={done} />
          </div>
        </div>
      )}
    </div>
  )
}
