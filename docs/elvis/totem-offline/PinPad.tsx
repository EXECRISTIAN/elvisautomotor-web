import { useEffect, useState } from 'react'
import { Delete, Lock } from 'lucide-react'

/** Teclado numérico grande para la contraseña (también acepta el teclado físico). */
export function PinPad({ title, hint, onSubmit, onCancel, minLen = 4, maxLen = 8, extra }: {
  title: string; hint?: string; minLen?: number; maxLen?: number
  onSubmit: (code: string) => string | void // devuelve un mensaje de error, o nada si está bien
  onCancel?: () => void; extra?: React.ReactNode
}) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const press = (d: string) => { setError(''); setCode((c) => (c.length < maxLen ? c + d : c)) }
  const del = () => setCode((c) => c.slice(0, -1))
  const ok = () => {
    if (code.length < minLen) { setError(`Tiene que tener al menos ${minLen} números.`); return }
    const e = onSubmit(code)
    setCode('')
    if (e) setError(e)
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') del()
      else if (e.key === 'Enter') ok()
      else if (e.key === 'Escape' && onCancel) onCancel()
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  })
  return (
    <div className="pin">
      <Lock className="pin-icon" />
      <h2>{title}</h2>
      {hint && <p className="pin-hint">{hint}</p>}
      <div className={`pin-dots${error ? ' bad' : ''}`}>{Array.from({ length: Math.max(minLen, code.length) }, (_, i) => <i key={i} className={i < code.length ? 'on' : ''} />)}</div>
      <p className="pin-error" role="alert">{error}</p>
      <div className="pin-keys">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} onClick={() => press(d)}>{d}</button>)}
        <button className="pin-del" aria-label="Borrar" onClick={del}><Delete /></button>
        <button onClick={() => press('0')}>0</button>
        <button className="pin-ok" onClick={ok}>OK</button>
      </div>
      {extra}
      {onCancel && <button className="pin-cancel" onClick={onCancel}>Cancelar</button>}
    </div>
  )
}
