'use client'

import { useEffect, useState } from 'react'
import { Maximize, Minimize } from 'lucide-react'

// Botón para entrar y salir de pantalla completa en el tótem y en la pantalla de turnos.
// Queda en una esquina, discreto; si el navegador no permite pantalla completa, no aparece.
export function FullscreenButton({ className = 'totem-fs', withLabel = false }: { className?: string; withLabel?: boolean } = {}) {
  const [supported, setSupported] = useState(false)
  const [on, setOn] = useState(false)
  useEffect(() => {
    const d = document as any
    setSupported(Boolean(document.documentElement.requestFullscreen || (document.documentElement as any).webkitRequestFullscreen))
    const sync = () => setOn(Boolean(d.fullscreenElement || d.webkitFullscreenElement))
    sync()
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    return () => { document.removeEventListener('fullscreenchange', sync); document.removeEventListener('webkitfullscreenchange', sync) }
  }, [])
  if (!supported) return null
  const toggle = () => {
    const d = document as any
    const el = document.documentElement as any
    const p = on ? (d.exitFullscreen?.() ?? d.webkitExitFullscreen?.()) : (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.())
    p?.catch?.(() => {})
  }
  return (
    <button type="button" className={className + (on ? ' on' : '')} onClick={toggle} aria-label={on ? 'Salir de pantalla completa' : 'Pantalla completa'} title={on ? 'Salir de pantalla completa' : 'Pantalla completa'}>
      {on ? <Minimize aria-hidden /> : <Maximize aria-hidden />}{withLabel && <span>{on ? 'Salir de pantalla completa' : 'Pantalla completa'}</span>}
    </button>
  )
}
