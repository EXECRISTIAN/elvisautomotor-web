import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import { TotemScreen } from '@/features/totem/TotemScreen'
import { TotemBoardScreen } from '@/features/totem/TotemBoardScreen'
import { TOTEM_REASONS } from '@/features/totem/options'
import { buildBoard, closeOldVisits, loadVisits, saveVisits, offlineConfig, type Visit } from './actions-offline'
import { imagesCss, revealMs, loadSettings, placesOf, saveSettings, registerSounds, themeVars, isLightTheme, loadDevice, activeTheme } from './settings'
import { SettingsView, loadStart } from './SettingsView'
import { LockScreen } from './LockScreen'
import { enterFullscreen } from './SecurityTab'
import { loadNet, netStatus, startSync } from './sync'
import { PairScreen } from './NetTab'
import { installRemote } from './remote'
import { KeyboardButton, OnScreenKeyboard } from './OnScreenKeyboard'
import { Check, Pencil, PhoneForwarded, Plus, Settings2, Trash2, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react'

const VIEWS: [string, string][] = [['totem', 'Tótem'], ['pantalla', 'Pantalla de turnos'], ['recepcion', 'Recepción'], ['configuraciones', 'Configuraciones']]
const loadPlaces = () => placesOf(loadSettings())

/** Editar los lugares ahí mismo: renombrar, agregar y quitar. Se guarda en la configuración (y llega a los otros equipos). */
function PlacesEditor({ onDone }: { onDone: (list: string[]) => void }) {
  const [list, setList] = useState(loadPlaces())
  const [add, setAdd] = useState('')
  const clean = (l: string[]) => [...new Set(l.map((x) => x.trim()).filter(Boolean))]
  const push = () => { if (add.trim()) { setList(clean([...list, add])); setAdd('') } }
  const save = () => {
    const l = clean(list); if (!l.length) return
    // El sonido de cada lugar lo sigue aunque le cambien el nombre.
    const st = loadSettings(); const before = loadPlaces(); const ps: Record<string, string> = {}
    list.forEach((name, i) => { const snd = st.placeSounds?.[before[i]]; if (snd && name.trim()) ps[name.trim()] = snd })
    saveSettings({ ...st, places: l, placeSounds: ps }); onDone(l)
  }
  return (
    <div className="off-places-edit">
      {list.map((p, i) => (
        <div key={i} className="off-place-row">
          <input value={p} aria-label={`Lugar ${i + 1}`} onChange={(e) => setList(list.map((x, j) => (j === i ? e.target.value : x)))} />
          <button className="off-icon" aria-label={`Quitar ${p}`} disabled={list.length <= 1} onClick={() => setList(list.filter((_, j) => j !== i))}><Trash2 /></button>
        </div>
      ))}
      <div className="off-place-row">
        <input value={add} placeholder="Nuevo lugar (ej. Box 3)" onChange={(e) => setAdd(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') push() }} />
        <button className="off-icon" aria-label="Agregar" disabled={!add.trim()} onClick={push}><Plus /></button>
      </div>
      <div className="off-place-actions">
        <button onClick={() => onDone(loadPlaces())}>Cancelar</button>
        <button className="off-place-save" disabled={!clean(list).length} onClick={save}><Check /> Guardar</button>
      </div>
    </div>
  )
}

/** Prende o apaga el sonido de la Pantalla de turnos con un toque. Con Wi-Fi, cambia en todos los equipos. */
function SoundToggle() {
  const [on, setOn] = useState(loadSettings().sound)
  useEffect(() => { const r = () => setOn(loadSettings().sound); window.addEventListener('elvis-settings', r); return () => window.removeEventListener('elvis-settings', r) }, [])
  const flip = () => { const s = loadSettings(); saveSettings({ ...s, sound: !s.sound }); setOn(!s.sound) }
  return (
    <button type="button" className={'off-snd' + (on ? ' on' : '')} aria-pressed={on} onClick={flip}
      title={on ? 'Sonido de la Pantalla de turnos activado. Tocá para silenciarlo en todos los equipos.' : 'Sonido apagado. Tocá para activarlo en todos los equipos.'}>
      {on ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}<span>{on ? 'Sonido activado' : 'Sonido apagado'}</span>
    </button>
  )
}

function Reception() {
  const [visits, setVisits] = useState<Visit[]>(loadVisits())
  // Cada equipo recuerda su lugar (ej. el celular del vendedor del Box 2).
  const [places, setPlaces] = useState(loadPlaces())
  const [editing, setEditing] = useState(false)
  const [place, setPlaceState] = useState(() => { try { return localStorage.getItem('elvis-place') || places[0] } catch { return places[0] } })
  useEffect(() => { const r = () => setPlaces(loadPlaces()); window.addEventListener('elvis-settings', r); return () => window.removeEventListener('elvis-settings', r) }, [])
  useEffect(() => { if (!places.includes(place)) setPlace(places[0]) }, [places])
  const setPlace = (p: string) => { setPlaceState(p); try { localStorage.setItem('elvis-place', p) } catch {} }
  useEffect(() => {
    const r = () => setVisits(loadVisits())
    window.addEventListener('storage', r); window.addEventListener('elvis-visits', r)
    return () => { window.removeEventListener('storage', r); window.removeEventListener('elvis-visits', r) }
  }, [])
  const set = (id: string, patch: Partial<Visit>) => saveVisits(loadVisits().map((v) => (v.id === id ? { ...v, ...patch } : v)))
  const label = (k: string) => loadSettings().layout.buttons.find((b) => b.key === k)?.label ?? TOTEM_REASONS.find((r) => r.key === k)?.label
  const next = visits.filter((v) => v.status === 'waiting').sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))[0]
  const callNext = () => { if (next) set(next.id, { status: 'attending', calledAt: new Date().toISOString(), location: place }) }
  const groups: [string, Visit['status']][] = [['Esperando', 'waiting'], ['En atención', 'attending'], ['Atendidos hoy', 'done']]
  const today = new Date().toDateString()
  const inGroup = (v: Visit, st: Visit['status']) => v.status === st && (st !== 'done' || new Date(v.createdAt).toDateString() === today)
  return (
    <div className="off-rec">
      <div className="off-rec-head"><h1>Recepción</h1><span className="off-rec-actions"><SoundToggle /><KeyboardButton /><a className="off-rec-cfg" href="#configuraciones"><Settings2 aria-hidden /> Configuraciones</a></span></div>
      <p>Llamá a cada visita desde acá: aparece en la Pantalla de turnos.</p>
      {editing
        ? <PlacesEditor onDone={(l) => { const i = places.indexOf(place); if (!l.includes(place)) setPlace(l[Math.min(Math.max(i, 0), l.length - 1)]); setPlaces(l); setEditing(false) }} />
        : <div className="off-places"><span className="off-places-head">Llamar a<button className="off-places-edit-btn" aria-label="Editar lugares" title="Editar lugares" onClick={() => setEditing(true)}><Pencil /></button></span>{places.map((p) => <button key={p} className={p === place ? 'on' : ''} onClick={() => setPlace(p)}>{p}</button>)}</div>}
      <button className="off-next" disabled={!next} onClick={callNext} autoFocus>
        <PhoneForwarded aria-hidden />
        <span><b>{next ? `Llamar al siguiente: ${next.code}` : 'No hay nadie esperando'}</b><small>{next ? `${next.name || 'Sin nombre'} · a ${place}` : 'Cuando alguien se registre en el tótem, aparece acá'}</small></span>
      </button>
      {groups.map(([title, st]) => (
        <section key={st}>
          <h2>{title} <small>{visits.filter((v) => inGroup(v, st)).length}</small></h2>
          {visits.filter((v) => inGroup(v, st)).length === 0 && <p className="off-empty">Nadie por ahora.</p>}
          {visits.filter((v) => inGroup(v, st)).map((v) => (
            <div className="off-row" key={v.id}>
              <b>{v.code}</b><span className="off-who">{v.name || 'Sin nombre'} · {label(v.reason)}{v.vehicle ? ` · ${v.vehicle}` : ''}</span>
              {st === 'waiting' && <button className="off-primary" onClick={() => set(v.id, { status: 'attending', calledAt: new Date().toISOString(), location: place })}>Llamar</button>}
              {st === 'attending' && <button onClick={() => set(v.id, { calledAt: new Date().toISOString() })}>Volver a llamar</button>}
              {st === 'attending' && <button onClick={() => set(v.id, { status: 'waiting', calledAt: undefined, location: undefined })}>Poner en espera</button>}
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
  useEffect(() => { const r = () => tick((n) => n + 1); window.addEventListener('storage', r); window.addEventListener('elvis-visits', r); return () => { window.removeEventListener('storage', r); window.removeEventListener('elvis-visits', r) } }, [])
  return <TotemBoardScreen initialBoard={buildBoard()} status={<NetIcon />} />
}

/** Ícono de la conexión Wi-Fi con los otros equipos, en el encabezado de la Pantalla de turnos. */
function NetIcon() {
  const [, tick] = useState(0)
  useEffect(() => { const r = () => tick((n) => n + 1); window.addEventListener('elvis-net-status', r); window.addEventListener('elvis-net', r); return () => { window.removeEventListener('elvis-net-status', r); window.removeEventListener('elvis-net', r) } }, [])
  const net = loadNet(); const st = netStatus()
  if (net.mode === 'solo') return <span className="tvb-ico is-off" title="Sin conectar con otros equipos (Configuraciones → Conexión)"><WifiOff aria-hidden /></span>
  return st.ok
    ? <span className="tvb-ico is-on" title={st.nube.ok ? 'Conectado con los demás equipos (por internet)' : 'Conectado con los demás equipos (por la red del local)'}><Wifi aria-hidden /></span>
    : <span className="tvb-ico is-bad" title="Buscando a los demás equipos (este sigue funcionando)"><WifiOff aria-hidden /></span>
}

function App() {
  const [view, setView] = useState(location.hash.slice(1) || loadStart())
  const [rev, setRev] = useState(0)
  useEffect(() => { const r = () => setRev((n) => n + 1); const st = (e: StorageEvent) => { if (e.key === 'elvis-totem-offline-settings') r() }; window.addEventListener('elvis-settings', r); window.addEventListener('storage', st); if ((window as any).__TOTEM_BACKGROUNDS__ || (window as any).__TOTEM_BACKGROUNDS_LITE__) r(); return () => { window.removeEventListener('elvis-settings', r); window.removeEventListener('storage', st) } }, [])
  const st = loadSettings()
  // Este equipo: luz del lugar, tipo de pantalla y tema de noche (se revisa la hora cada minuto).
  const dev = loadDevice()
  const themeNow = activeTheme(st, dev)
  const [, setMinute] = useState(0)
  useEffect(() => { const t = setInterval(() => setMinute((n) => n + 1), 60_000); return () => clearInterval(t) }, [])
  registerSounds(st)
  // Se desbloquea al poner la contraseña y se vuelve a bloquear al salir de Configuraciones.
  const [unlocked, setUnlocked] = useState(false)
  const [menu, setMenu] = useState(false)
  // Botón del menú oculto: aparece al mantener apretada la esquina 20 s. Menú bloqueado: pide la contraseña para abrirlo.
  const [revealed, setRevealed] = useState(false)
  const [askMenu, setAskMenu] = useState(false)
  const [holding, setHolding] = useState(false)
  const hold = useRef<number>(0)
  const pass = useRef(false)
  const startHold = () => { setHolding(true); hold.current = window.setTimeout(() => { setHolding(false); setRevealed(true); openMenu() }, revealMs(loadSettings())) }
  const stopHold = () => { clearTimeout(hold.current); setHolding(false) }
  // Al entrar sin contraseña activa queda abierto (si la activan adentro, se bloquea recién al salir).
  useEffect(() => { setUnlocked(view === 'configuraciones' && (pass.current || !(loadSettings().security.lock && loadSettings().security.hash))); pass.current = false }, [view])
  // Pantalla completa: el navegador solo la permite después de un toque; si alguien sale, vuelve al tocar.
  useEffect(() => {
    if (!st.security.fullscreen) return
    const k = () => enterFullscreen()
    window.addEventListener('pointerdown', k); return () => window.removeEventListener('pointerdown', k)
  }, [st.security.fullscreen])
  const menuLocked = st.security.lockMenu && st.security.lock && !!st.security.hash
  // Dentro de Configuraciones ya se puso la contraseña: para salir no se vuelve a pedir.
  function openMenu() { if (menuLocked && !(view === 'configuraciones' && unlocked)) setAskMenu(true); else setMenu(true) }
  // Control remoto: OK mantenido 20 s o la tecla Menú muestran el menú (con la contraseña si está bloqueado).
  useEffect(() => { const r = () => { setRevealed(true); openMenu() }; window.addEventListener('elvis-reveal-menu', r); return () => window.removeEventListener('elvis-reveal-menu', r) })
  const closeMenu = () => { setMenu(false); setRevealed(false) }
  // Ocultar el botón es para lo que ve el cliente (tótem y Pantalla de turnos). En Recepción y Configuraciones
  // siempre se ve: si no, quien lo oculta desde Configuraciones no tendría cómo salir.
  const customerView = view === 'totem' || view === 'pantalla'
  const showButton = !st.security.hideMenu || !customerView || revealed || menu
  const locked = st.security.lock && !!st.security.hash && !unlocked
  const layout = { buttons: st.layout.buttons, groups: st.reasonsMode === 'groups' ? st.layout.groups : [] }
  useEffect(() => { const r = () => setView(location.hash.slice(1) || loadStart()); window.addEventListener('hashchange', r); return () => window.removeEventListener('hashchange', r) }, [])
  return (
    <div className={'totem' + (showButton ? ' with-menu' : '')} style={themeVars(themeNow, st) as any} data-theme={themeNow} data-tone={isLightTheme(themeVars(themeNow, st)) ? 'light' : 'dark'} data-light={dev.light} data-screen={dev.screen} data-shape={st.shape ?? 'actual'}>
      <style>{imagesCss(st)}</style>
      {showButton ? <nav className={'off-nav v-' + view + (menu ? ' open' : '')}>
        {menu && VIEWS.map(([k, t]) => <a key={k} href={'#' + k} className={view === k ? 'on' : ''} onClick={() => { if (menuLocked) pass.current = true; closeMenu() }}>{t}</a>)}
        <button type="button" aria-label={menu ? 'Cerrar menú' : 'Abrir menú'} onClick={() => (menu ? closeMenu() : openMenu())}>{menu ? '✕' : '☰'}</button>
      </nav> : <div className={'off-hotspot' + (holding ? ' holding' : '')} style={{ '--hold': revealMs(st) + 'ms' } as any} aria-hidden onPointerDown={startHold} onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold} onContextMenu={(e) => e.preventDefault()} />}
      <OnScreenKeyboard />
      {askMenu && <div className="off-lock-over"><LockScreen s={st} title="Menú" onUnlock={() => { setAskMenu(false); setMenu(true) }} onCancel={() => { setAskMenu(false); setRevealed(false) }} /></div>}
      {view.startsWith('unir=') ? <PairScreen dev={view.slice(5)} /> : view === 'pantalla' ? <Board key={rev} /> : view === 'recepcion' ? <Reception /> : view === 'configuraciones' ? (locked ? <LockScreen s={st} onUnlock={() => setUnlocked(true)} onCancel={() => { location.hash = 'totem' }} /> : <SettingsView />) : <TotemScreen key={rev} initialConfig={offlineConfig()} rooftopSlug="" layout={layout} />}
    </div>
  )
}
installRemote()
closeOldVisits(); window.setInterval(closeOldVisits, 10 * 60_000)
startSync()
// En el link de internet (Tweakmark) la página queda guardada para abrirse sin internet.
if (location.protocol === 'https:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {})
createRoot(document.getElementById('root')!).render(<App />)
