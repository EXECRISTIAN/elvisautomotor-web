'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { checkDue, installAllowed, normalizePolicy } from '@/features/updates/policy'

import { tvThemeCss, type TvSettings } from './options'

type Screen = TvSettings & { id: string; configVersion: number; backgroundImage: string }
type KitWindow = Window & { ElvisTvKit?: { install: (win: Window, opts: Record<string, unknown>) => unknown }; ElvisAndroid?: Record<string, (...args: string[]) => unknown> }

const TOKEN_KEY = 'elvis-tv-display'
const POLL_MS = 20_000
const BUILD = process.env.ELVIS_APP_BUILD || 'dev'
const UPD_KEY = 'elvis-tv-web-update'

/**
 * Versión nueva de la pantalla publicada en el sistema: se aplica (recargando) según la política de la
 * pantalla: automática o manual, buscando cada N horas y, si se eligió, solo dentro del horario.
 */
function handleWebUpdate(updates: { enabled?: boolean; policy?: unknown; webBuild?: string } | undefined) {
  if (!updates?.webBuild || BUILD === 'dev') return
  const policy = normalizePolicy(updates.policy as never)
  if (updates.enabled === false) policy.auto = false
  let saved: { lastCheck: number; pending: string } = { lastCheck: 0, pending: '' }
  try { saved = { ...saved, ...JSON.parse(localStorage.getItem(UPD_KEY) || '{}') } } catch { /* sin almacenamiento */ }
  if (!saved.pending && checkDue(policy, saved.lastCheck)) {
    saved = { lastCheck: Date.now(), pending: updates.webBuild !== BUILD ? updates.webBuild : '' }
    try { localStorage.setItem(UPD_KEY, JSON.stringify(saved)) } catch { /* nada */ }
  }
  if (saved.pending && saved.pending !== BUILD && policy.auto && installAllowed(policy)) {
    try { localStorage.setItem(UPD_KEY, JSON.stringify({ ...saved, pending: '' })) } catch { /* nada */ }
    window.location.reload()
  } else if (saved.pending === BUILD) {
    try { localStorage.setItem(UPD_KEY, JSON.stringify({ ...saved, pending: '' })) } catch { /* nada */ }
  }
}

function loadKit(): Promise<void> {
  const w = window as KitWindow
  if (w.ElvisTvKit) return Promise.resolve()
  return new Promise((resolve) => {
    const script = document.createElement('script')
    script.src = '/tv-app/tv-kit.js'
    script.onload = () => resolve()
    script.onerror = () => resolve()
    document.head.appendChild(script)
  })
}

/** Tamaño y giro del contenido según cómo está colgado el TV. */
function frameStyle(orientation: string, overscan: number, w: number, h: number): React.CSSProperties {
  const mx = Math.round((w * overscan) / 100)
  const my = Math.round((h * overscan) / 100)
  const W = w - mx * 2
  const H = h - my * 2
  // Un navegador que ya gira la imagen (vertical de verdad) no necesita girar el contenido.
  const rotate = orientation !== 'landscape' && w > h
  if (!rotate) return { left: mx, top: my, width: W, height: H }
  // TV girado a la derecha (su parte de arriba quedó a la derecha): el contenido gira al revés, a la izquierda.
  if (orientation === 'portrait-right') return { left: mx, top: my, width: H, height: W, transformOrigin: '0 0', transform: `translateY(${H}px) rotate(-90deg)` }
  return { left: mx, top: my, width: H, height: W, transformOrigin: '0 0', transform: `translateX(${W}px) rotate(90deg)` }
}

export function TvDisplay() {
  const [token, setToken] = useState<string | null>(null)
  const [screen, setScreen] = useState<Screen | null>(null)
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(false)
  const [size, setSize] = useState({ w: 1920, h: 1080 })
  const [pointer, setPointer] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  const failures = useRef(0)
  const screenRef = useRef<Screen | null>(null)

  const openMenu = useCallback(() => {
    const w = window as KitWindow
    if (w.ElvisAndroid?.openSetup) w.ElvisAndroid.openSetup('menu')
    else window.location.href = '/tv-app/index.html#menu'
  }, [])

  // Clave de la pantalla: llega en la dirección la primera vez y queda guardada.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    let k = params.get('k')
    try {
      if (k) localStorage.setItem(TOKEN_KEY, k)
      else k = localStorage.getItem(TOKEN_KEY)
    } catch { /* sin almacenamiento: se usa la de la dirección */ }
    if (params.get('k')) window.history.replaceState(null, '', '/tv')
    if (!k) { window.location.href = '/tv-app/index.html#setup'; return }
    const id = window.setTimeout(() => setToken(k), 0)
    return () => window.clearTimeout(id)
  }, [])

  const sentPolicy = useRef('')
  const poll = useCallback(async (k: string) => {
    try {
      const w = window as KitWindow
      const appInfo = w.ElvisAndroid?.appInfo ? JSON.parse(String(w.ElvisAndroid.appInfo())) : null
      const query = new URLSearchParams({ app: appInfo?.versionName || 'web', model: appInfo?.model || navigator.userAgent.slice(0, 80) })
      const response = await fetch(`/api/tv/device?${query}`, { headers: { Authorization: `Bearer ${k}` }, cache: 'no-store' })
      if (response.status === 401) {
        setError('Esta pantalla no está vinculada o la desactivaron en el panel.')
        try { localStorage.removeItem(TOKEN_KEY) } catch { /* nada */ }
        window.setTimeout(() => {
          if (w.ElvisAndroid?.openSetup) w.ElvisAndroid.openSetup('setup')
          else window.location.href = '/tv-app/index.html#setup'
        }, 6000)
        return
      }
      if (!response.ok) throw new Error(String(response.status))
      const body = await response.json()
      failures.current = 0
      setOffline(false)
      if (!screenRef.current || screenRef.current.configVersion !== body.screen.configVersion) {
        screenRef.current = body.screen
        setScreen(body.screen)
      }
      // La app de Android usa la misma política para instalar sus propias versiones nuevas.
      const policyJson = JSON.stringify({ ...normalizePolicy(body.updates?.policy), enabled: body.updates?.enabled !== false })
      if (w.ElvisAndroid?.setUpdatePolicy && policyJson !== sentPolicy.current) { w.ElvisAndroid.setUpdatePolicy(policyJson); sentPolicy.current = policyJson }
      handleWebUpdate(body.updates)
    } catch {
      failures.current += 1
      if (failures.current >= 2) setOffline(true)
    }
  }, [])

  useEffect(() => {
    if (!token) return
    const first = window.setTimeout(() => { void poll(token) }, 0)
    const timer = window.setInterval(() => { void poll(token) }, POLL_MS)
    return () => { window.clearTimeout(first); window.clearInterval(timer) }
  }, [token, poll])

  useEffect(() => {
    const update = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  // Control remoto y teclado también fuera del contenido (por ejemplo, antes de que cargue).
  const hideTimer = useRef(0)
  const showPointer = useCallback(() => {
    setPointer(true)
    window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => setPointer(false), 4000)
  }, [])

  useEffect(() => {
    const move = showPointer
    window.addEventListener('mousemove', move)
    void loadKit().then(() => (window as KitWindow).ElvisTvKit?.install(window, { onMenu: openMenu, keyboardOnClick: false }))
    return () => { window.removeEventListener('mousemove', move); window.clearTimeout(hideTimer.current) }
  }, [openMenu, showPointer])

  /** Aplica el tema dentro del contenido y prepara el control remoto ahí. */
  const prepareFrame = useCallback(() => {
    const doc = frame.current?.contentDocument
    const win = frame.current?.contentWindow as KitWindow | null
    const current = screenRef.current
    if (!doc || !win || !current) return
    let style = doc.getElementById('etv-theme') as HTMLStyleElement | null
    if (!style) { style = doc.createElement('style'); style.id = 'etv-theme'; doc.head.appendChild(style) }
    style.textContent = tvThemeCss(current, current.backgroundImage)
    doc.documentElement.style.setProperty('--etv-ring', current.theme === 'yellow' || current.theme === 'light' ? '#111111' : current.colors.accent)
    // El mouse se mueve sobre el contenido (iframe): también ahí muestra el botón de configurar.
    if (!doc.documentElement.hasAttribute('data-etv-pointer')) {
      doc.documentElement.setAttribute('data-etv-pointer', '1')
      doc.addEventListener('mousemove', showPointer)
    }
    void loadKit().then(() => {
      const kit = (window as KitWindow).ElvisTvKit
      if (kit && !doc.documentElement.hasAttribute('data-etv')) {
        kit.install(win, { onMenu: openMenu, autoSound: true, onBack: () => undefined })
      }
      win.focus()
    })
  }, [openMenu, showPointer])

  useEffect(() => { prepareFrame() }, [screen, prepareFrame])

  if (error) {
    return <main style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', background: '#000', color: '#f5f3ee', fontSize: 32, textAlign: 'center', padding: 40 }}>{error}<br />Abriendo la configuración…</main>
  }

  const src = screen ? (screen.view === 'totem' ? '/totem?tv=1' : '/totem/pantalla?tv=1') : ''
  return (
    <main style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: screen?.theme === 'light' ? '#f4f2ec' : '#000', cursor: pointer ? 'auto' : 'none' }}>
      {screen && (
        <iframe
          key={src}
          ref={frame}
          src={src}
          title={screen.name}
          onLoad={prepareFrame}
          allow="autoplay"
          style={{ position: 'absolute', border: 0, display: 'block', ...frameStyle(screen.orientation, screen.overscan, size.w, size.h) }}
        />
      )}
      {!screen && !offline && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#a29d93', fontSize: 28 }}>Conectando con el sistema…</div>}
      {offline && (
        <div style={{ position: 'absolute', left: 24, bottom: 24, padding: '10px 18px', borderRadius: 8, background: 'rgba(0,0,0,.8)', color: '#ffb1a6', fontSize: 20, zIndex: 5 }}>
          Sin conexión con el sistema · reintentando
        </div>
      )}
      {pointer && (
        <button type="button" onClick={openMenu} style={{ position: 'absolute', right: 24, top: 24, zIndex: 6, padding: '12px 20px', border: '1px solid #444', borderRadius: 8, background: 'rgba(0,0,0,.8)', color: '#fff', fontSize: 20, cursor: 'pointer' }}>
          ⚙ Configurar pantalla
        </button>
      )}
    </main>
  )
}
