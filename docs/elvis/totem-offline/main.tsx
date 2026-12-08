import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { TotemScreen } from '@/features/totem/TotemScreen'
import { TotemBoardScreen } from '@/features/totem/TotemBoardScreen'
import { TOTEM_REASONS } from '@/features/totem/options'
import { buildBoard, loadVisits, saveVisits, offlineConfig, type Visit } from './actions-offline'
import { imagesCss, loadSettings, registerSounds, themeVars } from './settings'
import { SettingsView } from './SettingsView'
import { LockScreen } from './LockScreen'
import { enterFullscreen } from './SecurityTab'

const VIEWS: [string, string][] = [['totem', 'Tótem'], ['pantalla', 'Pantalla de turnos'], ['recepcion', 'Recepción'], ['configuraciones', 'Configuraciones']]
const PLACES = ['Box 1', 'Box 2', 'Escritorio de ventas', 'Gestoría']

function Reception() {
  const [visits, setVisits] = useState<Visit[]>(loadVisits())
  const [place, setPlace] = useState(PLACES[0])
  useEffect(() => {
    const r = () => setVisits(loadVisits())
    window.addEventListener('storage', r); window.addEventListener('elvis-visits', r)
    return () => { window.removeEventListener('storage', r); window.removeEventListener('elvis-visits', r) }
  }, [])
  const set = (id: string, patch: Partial<Visit>) => saveVisits(loadVisits().map((v) => (v.id === id ? { ...v, ...patch } : v)))
  const label = (k: string) => loadSettings().layout.buttons.find((b) => b.key === k)?.label ?? TOTEM_REASONS.find((r) => r.key === k)?.label
  const groups: [string, Visit['status']][] = [['Esperando', 'waiting'], ['En atención', 'attending'], ['Atendidos', 'done']]
  return (
    <div className="off-rec">
      <h1>Recepción</h1>
      <p>Llamá a cada visita desde acá: aparece en la Pantalla de turnos.</p>
      <div className="off-places"><span>Llamar a</span>{PLACES.map((p) => <button key={p} className={p === place ? 'on' : ''} onClick={() => setPlace(p)}>{p}</button>)}</div>
      {groups.map(([title, st]) => (
        <section key={st}>
          <h2>{title} <small>{visits.filter((v) => v.status === st).length}</small></h2>
          {visits.filter((v) => v.status === st).length === 0 && <p className="off-empty">Nadie por ahora.</p>}
          {visits.filter((v) => v.status === st).map((v) => (
            <div className="off-row" key={v.id}>
              <b>{v.code}</b><span className="off-who">{v.name || 'Sin nombre'} · {label(v.reason)}{v.vehicle ? ` · ${v.vehicle}` : ''}</span>
              {st === 'waiting' && <button className="off-primary" onClick={() => set(v.id, { status: 'attending', calledAt: new Date().toISOString(), location: place })}>Llamar</button>}
              {st === 'attending' && <button onClick={() => set(v.id, { calledAt: new Date().toISOString() })}>Volver a llamar</button>}
              {st === 'attending' && <button onClick={() => set(v.id, { status: 'done' })}>Terminar</button>}
            </div>
          ))}
        </section>
      ))}
      <button className="off-clear" onClick={() => { if (confirm('¿Borrar todas las visitas de prueba?')) saveVisits([]) }}>Borrar todo</button>
    </div>
  )
}

function Board() {
  const [, tick] = useState(0)
  useEffect(() => { const r = () => tick((n) => n + 1); window.addEventListener('storage', r); return () => window.removeEventListener('storage', r) }, [])
  return <TotemBoardScreen initialBoard={buildBoard()} />
}

function App() {
  const [view, setView] = useState(location.hash.slice(1) || 'totem')
  const [rev, setRev] = useState(0)
  useEffect(() => { const r = () => setRev((n) => n + 1); const st = (e: StorageEvent) => { if (e.key === 'elvis-totem-offline-settings') r() }; window.addEventListener('elvis-settings', r); window.addEventListener('storage', st); return () => { window.removeEventListener('elvis-settings', r); window.removeEventListener('storage', st) } }, [])
  const st = loadSettings()
  registerSounds(st)
  // Se desbloquea al poner la contraseña y se vuelve a bloquear al salir de Configuraciones.
  const [unlocked, setUnlocked] = useState(false)
  const [menu, setMenu] = useState(false)
  // Al entrar sin contraseña activa queda abierto (si la activan adentro, se bloquea recién al salir).
  useEffect(() => { setUnlocked(view === 'configuraciones' && !(loadSettings().security.lock && loadSettings().security.hash)) }, [view])
  // Pantalla completa: el navegador solo la permite después de un toque; si alguien sale, vuelve al tocar.
  useEffect(() => {
    if (!st.security.fullscreen) return
    const k = () => enterFullscreen()
    window.addEventListener('pointerdown', k); return () => window.removeEventListener('pointerdown', k)
  }, [st.security.fullscreen])
  const locked = st.security.lock && !!st.security.hash && !unlocked
  const layout = { buttons: st.layout.buttons, groups: st.reasonsMode === 'groups' ? st.layout.groups : [] }
  useEffect(() => { const r = () => setView(location.hash.slice(1) || 'totem'); window.addEventListener('hashchange', r); return () => window.removeEventListener('hashchange', r) }, [])
  return (
    <div className="totem" style={themeVars(st.theme, st) as any} data-theme={st.theme}>
      <style>{imagesCss(st)}</style>
      <nav className={'off-nav' + (menu ? ' open' : '')}>
        {menu && VIEWS.map(([k, t]) => <a key={k} href={'#' + k} className={view === k ? 'on' : ''} onClick={() => setMenu(false)}>{t}</a>)}
        <button type="button" aria-label={menu ? 'Cerrar menú' : 'Abrir menú'} onClick={() => setMenu(!menu)}>{menu ? '✕' : '☰'}</button>
      </nav>
      {view === 'pantalla' ? <Board key={rev} /> : view === 'recepcion' ? <Reception /> : view === 'configuraciones' ? (locked ? <LockScreen s={st} onUnlock={() => setUnlocked(true)} onCancel={() => { location.hash = 'totem' }} /> : <SettingsView />) : <TotemScreen key={rev} initialConfig={offlineConfig()} rooftopSlug="" layout={layout} />}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
