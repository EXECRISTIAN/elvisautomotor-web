'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { CalendarCheck, Settings, UserPlus, Users } from 'lucide-react'

import { CHECK_EVERY_OPTIONS, describePolicy, type UpdatePolicy } from '@/features/updates/policy'

import { ClientList, LeadEditor, Pendientes, PersonDetail } from './MovilClientes'
import { buildPeople, when } from './people'
import { checkForUpdate, installUpdate, setUpdatePolicy, startUpdates, updateStore, type UpdateState } from './updates'
import { login, logout, movilStore, saveSettings, startMovil, syncNow, wipeLocal, type MovilSettings, type MovilState } from './sync'
import { site } from '@/features/site'

type Route = { tab: 'clientes' | 'pendientes' | 'nuevo' | 'ajustes'; person?: string }

function parseHash(hash: string): Route {
  const h = decodeURIComponent(hash.replace(/^#\/?/, ''))
  if (h.startsWith('c/')) return { tab: 'clientes', person: h.slice(2) }
  if (h === 'pendientes' || h === 'nuevo' || h === 'ajustes') return { tab: h }
  return { tab: 'clientes' }
}

const go = (hash: string) => { window.location.hash = hash }

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

export function MovilApp({ build }: { build: string }) {
  const s = useSyncExternalStore(movilStore.subscribe, movilStore.get, movilStore.get)
  const [route, setRoute] = useState<Route>({ tab: 'clientes' })
  const [systemDark, setSystemDark] = useState(false)
  const [wide, setWide] = useState(false)
  const [toast, setToast] = useState('')
  const up = useSyncExternalStore(updateStore.subscribe, updateStore.get, updateStore.get)
  const [install, setInstall] = useState<InstallPrompt | null>(null)
  const [standalone, setStandalone] = useState(false)
  const sheetOpen = useRef(false)

  const say = useCallback((text: string) => { setToast(text); window.setTimeout(() => setToast(''), 2600) }, [])

  /* inicio, rutas, tema del teléfono */
  useEffect(() => {
    void startMovil()
    const onHash = () => setRoute(parseHash(window.location.hash))
    onHash()
    window.addEventListener('hashchange', onHash)
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onMq = () => setSystemDark(mq.matches)
    onMq()
    mq.addEventListener('change', onMq)
    // Tablet acostada o pantalla ancha: lista y ficha una al lado de la otra.
    const mw = window.matchMedia('(min-width: 980px)')
    const onMw = () => setWide(mw.matches)
    onMw()
    mw.addEventListener('change', onMw)
    setStandalone(window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)
    const onInstall = (e: Event) => { e.preventDefault(); setInstall(e as InstallPrompt) }
    window.addEventListener('beforeinstallprompt', onInstall)
    window.addEventListener('appinstalled', () => { setInstall(null); setStandalone(true) })
    return () => {
      window.removeEventListener('hashchange', onHash)
      mq.removeEventListener('change', onMq)
      mw.removeEventListener('change', onMw)
      window.removeEventListener('beforeinstallprompt', onInstall)
    }
  }, [])

  /* actualizaciones de la app: según Ajustes (automáticas o manuales, cada cuánto y en qué horario) */
  useEffect(() => {
    if (s.ready) void startUpdates(build, s.settings.updates, () => sheetOpen.current)
    setUpdatePolicy(s.settings.updates)
  }, [s.ready, s.settings.updates, build])

  const theme = s.settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : s.settings.theme
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]:not([media])')?.remove()
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    meta.content = theme === 'dark' ? '#070707' : '#ffffff'
    document.head.appendChild(meta)
  }, [theme])

  const viewer = s.reference?.viewer || null
  const people = useMemo(() => buildPeople(s.customers, s.leads, viewer?.id || null), [s.customers, s.leads, viewer?.id])
  const pendingKeys = useMemo(() => {
    const keys = new Set<string>()
    for (const ch of s.changes) {
      const p = ch.payload as Record<string, unknown>
      for (const person of people) {
        if (person.customer?.id && (p.customerId === person.customer.id)) keys.add(person.key)
        if (person.leads.some((l) => l.id === p.leadId || l.id === p.tmpId)) keys.add(person.key)
      }
    }
    return keys
  }, [s.changes, people])
  // Un cliente cargado sin conexión cambia de id cuando el sistema lo guarda: seguir mostrándolo.
  useEffect(() => {
    const tmp = route.person?.startsWith('l:tmp_') ? route.person.slice(2) : ''
    const done = tmp ? s.renamed[tmp] : undefined
    if (!done) return
    const key = done.customerId && people.some((p) => p.key === `c:${done.customerId}`) ? `c:${done.customerId}` : `l:${done.leadId}`
    if (people.some((p) => p.key === key)) window.location.replace(`#c/${key}`)
  }, [route.person, s.renamed, people])
  const rejected = s.changes.filter((c) => c.state === 'rejected').length
  const pending = s.changes.length - rejected

  if (!s.ready) return <div className="mv" data-theme={theme}><div className="mv-login"><span className="mv-spin" /></div></div>

  const hasData = s.customers.length + s.leads.length > 0
  if (s.needsLogin && !hasData) {
    return <div className="mv" data-theme={theme} data-size={s.settings.textSize}><Login /></div>
  }

  const person = route.person ? people.find((p) => p.key === route.person) : undefined
  const title = route.person && !wide ? (person?.name || 'Cliente') : route.tab === 'pendientes' ? 'Para hacer' : route.tab === 'nuevo' ? 'Cliente nuevo' : route.tab === 'ajustes' ? 'Ajustes' : 'Clientes'

  return (
    <div className="mv" data-theme={theme} data-size={s.settings.textSize}>
      <header className="mv-top">
        {route.person && !wide
          ? <button type="button" className="mv-back" aria-label="Volver" onClick={() => (window.history.length > 1 ? window.history.back() : go('clientes'))}>‹</button>
          : <span className="mv-mark" aria-hidden>AE</span>}
        <div className="mv-title">{title}<small>{viewer?.name || site.brand.name}</small></div>
        <SyncChip s={s} pending={pending} rejected={rejected} onClick={() => { if (!s.online) say('Sin internet. Los cambios quedan guardados en el teléfono.'); else void syncNow(true) }} />
      </header>

      <main className="mv-main">
        <div className="mv-wrap">
          {s.needsLogin && <ExpiredBanner />}
          {up.next && route.tab !== 'ajustes' && (!s.settings.updates.auto || s.settings.updates.when === 'window') && (
            <div className="mv-banner is-info"><div><b>Versión nueva lista para instalar</b>{s.settings.updates.auto ? `Se instala sola entre las ${s.settings.updates.from} y las ${s.settings.updates.to}.` : 'Las actualizaciones están en modo manual.'}<div className="mv-btns"><button type="button" className="mv-btn is-small is-primary" disabled={Boolean(up.busy)} onClick={() => void installUpdate()}>Instalar ahora</button></div></div></div>
          )}
          {!s.online && <div className="mv-banner"><div><b>Sin internet</b>Podés seguir trabajando. Todo se guarda en el teléfono y se envía solo cuando vuelva la conexión.</div></div>}
          {s.online && s.error && <div className="mv-banner is-warn"><div>{s.error}</div></div>}
          {rejected > 0 && route.tab !== 'ajustes' && !route.person && (
            <div className="mv-banner is-bad"><div><b>{rejected === 1 ? '1 cambio no se pudo guardar' : `${rejected} cambios no se pudieron guardar`}</b>Abrí el cliente (marcado “sin enviar”) para ver el motivo.</div></div>
          )}
        </div>

        {wide && route.tab === 'clientes' ? (
          <div className="mv-split">
            <div className="mv-split-list"><ClientList people={people} viewer={viewer} settings={s.settings} pendingKeys={pendingKeys} selected={route.person} onOpen={(key) => go(`c/${key}`)} onScope={(scope) => void saveSettings({ scope })} /></div>
            <div className="mv-split-detail">
              {route.person ? (person
            ? <PersonDetail key={person.key} person={person} viewer={viewer} reference={s.reference} changes={s.changes} onSheet={(open) => { sheetOpen.current = open }} />
            : <div className="mv-wrap"><div className="mv-empty">Este cliente ya no está en el teléfono. <button type="button" className="mv-btn is-small" onClick={() => go('clientes')}>Volver a la lista</button></div></div>) : <div className="mv-wrap"><div className="mv-empty">Elegí un cliente de la lista para ver su ficha.</div></div>}
            </div>
          </div>
        ) : route.person ? (
          person
            ? <PersonDetail key={person.key} person={person} viewer={viewer} reference={s.reference} changes={s.changes} onSheet={(open) => { sheetOpen.current = open }} />
            : <div className="mv-wrap"><div className="mv-empty">Este cliente ya no está en el teléfono. <button type="button" className="mv-btn is-small" onClick={() => go('clientes')}>Volver a la lista</button></div></div>
        ) : route.tab === 'pendientes' ? (
          <Pendientes people={settingsScope(people, s.settings, viewer)} onOpen={(key) => go(`c/${key}`)} />
        ) : route.tab === 'nuevo' ? (
          <div className="mv-wrap">
            <section className="mv-card">
              <LeadEditor key={s.changes.length} lead={null} person={null} viewer={viewer} reference={s.reference} onDone={(key) => { say('Cliente guardado'); if (key) go(`c/${key}`) }} />
            </section>
          </div>
        ) : route.tab === 'ajustes' ? (
          <Ajustes s={s} up={up} install={install} standalone={standalone} onInstalled={() => setInstall(null)} say={say} />
        ) : (
          <ClientList people={people} viewer={viewer} settings={s.settings} pendingKeys={pendingKeys} selected={route.person} onOpen={(key) => go(`c/${key}`)} onScope={(scope) => void saveSettings({ scope })} />
        )}
      </main>

      <nav className="mv-nav" aria-label="Secciones">
        <NavButton on={route.tab === 'clientes'} onClick={() => go('clientes')} icon={<Users />} text="Clientes" />
        <NavButton on={route.tab === 'pendientes' && !route.person} onClick={() => go('pendientes')} icon={<CalendarCheck />} text="Para hacer" />
        <NavButton on={route.tab === 'nuevo'} onClick={() => go('nuevo')} icon={<UserPlus />} text="Nuevo" />
        <NavButton on={route.tab === 'ajustes'} onClick={() => go('ajustes')} icon={<Settings />} text="Ajustes" badge={s.changes.length || undefined} />
      </nav>

      {toast && <div className="mv-toast" role="status">{toast}</div>}
    </div>
  )
}

function settingsScope<T extends { mine: boolean }>(people: T[], settings: MovilSettings, viewer: { id: string } | null) {
  return settings.scope === 'mine' && viewer ? people.filter((p) => p.mine) : people
}

function NavButton({ on, onClick, icon, text, badge }: { on: boolean; onClick: () => void; icon: React.ReactNode; text: string; badge?: number }) {
  return (
    <button type="button" className={on ? 'is-on' : ''} onClick={onClick} aria-current={on ? 'page' : undefined}>
      {icon}{text}{badge ? <span className="mv-badge" aria-label={`${badge} sin enviar`}>{badge}</span> : null}
    </button>
  )
}

function SyncChip({ s, pending, rejected, onClick }: { s: MovilState; pending: number; rejected: number; onClick: () => void }) {
  let dot = ''
  let text = s.lastSyncAt ? `Al día · ${when(s.lastSyncAt)}` : 'Sin sincronizar'
  if (!s.online) { dot = 'is-off'; text = pending ? `Sin internet · ${pending} sin enviar` : 'Sin internet' }
  else if (rejected) { dot = 'is-bad'; text = `${rejected} con problema` }
  else if (pending) { dot = 'is-pend'; text = `${pending} sin enviar` }
  else if (s.error) dot = 'is-pend'
  return (
    <button type="button" className="mv-sync" onClick={onClick} aria-label={`Sincronizar. ${text}`}>
      {s.syncing ? <span className="mv-spin" /> : <span className={`mv-dot ${dot}`} />}
      <span>{s.syncing ? 'Sincronizando…' : text}</span>
    </button>
  )
}

/* ================================================================== ingreso */

function LoginForm({ compact }: { compact?: boolean }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setErr('')
    try { await login(email.trim(), password) } catch (error) { setErr(error instanceof Error ? error.message : 'No se pudo ingresar.') } finally { setBusy(false) }
  }
  return (
    <form className="mv-form" onSubmit={(e) => void submit(e)}>
      <label className="mv-field"><span>Usuario o email</span><input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoCapitalize="none" inputMode="email" required /></label>
      <label className="mv-field"><span>Contraseña</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></label>
      {err && <p className="mv-err" role="alert">{err}</p>}
      <button type="submit" className="mv-btn is-primary is-block" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'}</button>
      {!compact && <p style={{ margin: 0, fontSize: '.82em', color: 'var(--mute)' }}>Usá el mismo usuario del panel. La sesión queda abierta 30 días en este teléfono.</p>}
    </form>
  )
}

function Login() {
  return (
    <div className="mv-login">
      <div className="mv-login-box">
        <span className="mv-mark" aria-hidden>AE</span>
        <h1>{site.apps.mobileName}</h1>
        <p>Tus clientes y consultas en el celular, también sin internet.</p>
        <LoginForm />
      </div>
    </div>
  )
}

function ExpiredBanner() {
  const [open, setOpen] = useState(false)
  return (
    <div className="mv-banner is-warn">
      <div style={{ flex: 1 }}>
        <b>La sesión venció</b>
        Los datos y cambios guardados en el teléfono siguen acá. Ingresá de nuevo para sincronizar.
        {open ? <div style={{ marginTop: 10 }}><LoginForm compact /></div> : <div className="mv-btns"><button type="button" className="mv-btn is-small is-primary" onClick={() => setOpen(true)}>Ingresar</button></div>}
      </div>
    </div>
  )
}

/* ================================================================== ajustes */

function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: ReadonlyArray<[T, string]>; onChange: (v: T) => void; label: string }) {
  return (
    <div className="mv-seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => <button key={String(v)} type="button" role="radio" aria-checked={value === v} className={value === v ? 'is-on' : ''} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  )
}

function Ajustes({ s, up, install, standalone, onInstalled, say }: {
  s: MovilState
  up: UpdateState
  install: InstallPrompt | null
  standalone: boolean
  onInstalled: () => void
  say: (t: string) => void
}) {
  const [storage, setStorage] = useState('')
  const [wipeOnLogout, setWipeOnLogout] = useState(true)
  const [ios, setIos] = useState(false)
  useEffect(() => {
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
    void navigator.storage?.estimate?.().then((e) => { if (e.usage != null) setStorage(`${(e.usage / 1_048_576).toFixed(1)} MB usados`) }).catch(() => null)
  }, [s.customers.length, s.leads.length])
  const st = s.settings
  const set = (patch: Partial<MovilSettings>) => void saveSettings(patch)
  const upd = st.updates
  const setUpd = (patch: Partial<UpdatePolicy>) => set({ updates: { ...upd, ...patch } })
  const viewer = s.reference?.viewer

  return (
    <div className="mv-wrap">
      <section className="mv-card">
        <h2>Pantalla</h2>
        <div className="mv-set"><div>Tema</div><Seg label="Tema" value={st.theme} onChange={(theme) => set({ theme })} options={[['system', 'Del teléfono'], ['light', 'Claro'], ['dark', 'Oscuro']]} /></div>
        <div className="mv-set"><div>Tamaño de letra</div><Seg label="Tamaño de letra" value={st.textSize} onChange={(textSize) => set({ textSize })} options={[['normal', 'Normal'], ['large', 'Grande']]} /></div>
        {viewer && <div className="mv-set"><div>Al abrir mostrar<small>Se puede cambiar en la lista.</small></div><Seg label="Clientes a mostrar" value={st.scope} onChange={(scope) => set({ scope })} options={[['mine', 'Solo míos'], ['all', 'Todo el equipo']]} /></div>}
      </section>

      <section className="mv-card">
        <h2>Sincronización</h2>
        <div className="mv-set">
          <div>Sincronizar sola<small>Mientras la app está abierta, al volver a ella y al recuperar internet.</small></div>
          <button type="button" role="switch" aria-checked={st.autoSync} aria-label="Sincronizar sola" className={`mv-switch${st.autoSync ? ' is-on' : ''}`} onClick={() => set({ autoSync: !st.autoSync })} />
        </div>
        {st.autoSync && <div className="mv-set"><div>Cada</div><Seg label="Frecuencia" value={st.syncEveryMin} onChange={(syncEveryMin) => set({ syncEveryMin })} options={[[1, '1 min'], [2, '2 min'], [5, '5 min'], [15, '15 min']]} /></div>}
        {st.autoSync && (
          <div className="mv-set">
            <div>Solo en un horario<small>Fuera del horario no sincroniza sola (lo que cargues se envía igual).</small></div>
            <button type="button" role="switch" aria-checked={st.syncWindow} aria-label="Sincronizar solo en un horario" className={`mv-switch${st.syncWindow ? ' is-on' : ''}`} onClick={() => set({ syncWindow: !st.syncWindow })} />
          </div>
        )}
        {st.autoSync && st.syncWindow && <TimeRange label="Horario de sincronización" from={st.syncFrom} to={st.syncTo} onChange={(syncFrom, syncTo) => set({ syncFrom, syncTo })} />}
        <div className="mv-set">
          <div>Última vez<small>{s.lastSyncAt ? when(s.lastSyncAt) : 'Nunca'}{s.changes.length ? ` · ${s.changes.length} cambio(s) sin enviar` : ' · todo enviado'}</small></div>
          <button type="button" className="mv-btn is-small is-primary" disabled={s.syncing} onClick={() => void syncNow(true).then(() => say(movilStore.get().error || 'Sincronizado'))}>{s.syncing ? 'Sincronizando…' : 'Sincronizar ahora'}</button>
        </div>
      </section>

      <section className="mv-card">
        <h2>App</h2>
        {!standalone && (
          <div className="mv-set">
            <div>Instalar en este {ios ? 'iPhone / iPad' : 'teléfono'}
              <small>{install ? 'Queda con su ícono y se abre a pantalla completa.' : ios ? 'En Safari tocá Compartir (□↑) y después “Agregar a inicio”.' : 'Desde el menú ⋮ del navegador elegí “Instalar app” o “Agregar a pantalla principal”.'}</small>
            </div>
            {install && <button type="button" className="mv-btn is-small is-primary" onClick={() => { void install.prompt(); void install.userChoice.then((c) => { if (c.outcome === 'accepted') onInstalled() }) }}>Instalar</button>}
          </div>
        )}
        {standalone && <div className="mv-set"><div>Instalada<small>Se abre desde su ícono, también sin internet.</small></div></div>}
      </section>

      <section className="mv-card">
        <h2>Actualizaciones de la app</h2>
        <div className="mv-set">
          <div>Actualizar sola<small>{describePolicy(upd)}</small></div>
          <button type="button" role="switch" aria-checked={upd.auto} aria-label="Actualizar sola" className={`mv-switch${upd.auto ? ' is-on' : ''}`} onClick={() => setUpd({ auto: !upd.auto })} />
        </div>
        {upd.auto && <div className="mv-set"><div>Buscar versiones nuevas</div><Seg label="Cada cuánto buscar" value={upd.everyHours} onChange={(everyHours) => setUpd({ everyHours })} options={CHECK_EVERY_OPTIONS.map((h) => [h, h === 24 ? '1 día' : `${h} h`] as [number, string])} /></div>}
        {upd.auto && <div className="mv-set"><div>Instalar</div><Seg label="Cuándo instalar" value={upd.when} onChange={(when) => setUpd({ when })} options={[['ready', 'Apenas esté'], ['window', 'En un horario']]} /></div>}
        {upd.auto && upd.when === 'window' && <TimeRange label="Horario de instalación" from={upd.from} to={upd.to} onChange={(from, to) => setUpd({ from, to })} />}
        <div className="mv-set">
          <div>Versión instalada<small>{up.running}{up.lastCheck ? ` · buscada ${when(new Date(up.lastCheck).toISOString())}` : ''}{up.next ? ` · nueva lista: ${up.next}` : ''}</small>{up.message && <small>{up.message}</small>}</div>
          {up.next
            ? <button type="button" className="mv-btn is-small is-primary" disabled={Boolean(up.busy)} onClick={() => void installUpdate()}>{up.busy === 'installing' ? 'Instalando…' : 'Instalar ahora'}</button>
            : <button type="button" className="mv-btn is-small" disabled={!up.supported || Boolean(up.busy) || !s.online} onClick={() => void checkForUpdate(true)}>{up.busy === 'checking' ? 'Buscando…' : up.busy === 'downloading' ? 'Descargando…' : 'Buscar ahora'}</button>}
        </div>
        {!up.supported && <p className="mv-note" style={{ marginTop: 8 }}>Este navegador no permite guardar la app: se usa siempre la última versión del sistema.</p>}
      </section>

      <section className="mv-card">
        <h2>Datos en el teléfono</h2>
        <div className="mv-set"><div>Guardados<small>{s.customers.length} clientes · {s.leads.length} consultas{storage ? ` · ${storage}` : ''}</small></div></div>
        <div className="mv-set">
          <div>Volver a descargar todo<small>Borra la copia del teléfono y la baja de nuevo. Los cambios sin enviar se pierden.</small></div>
          <button type="button" className="mv-btn is-small" disabled={!s.online} onClick={() => {
            if (s.changes.length && !window.confirm(`Hay ${s.changes.length} cambio(s) sin enviar que se van a perder. ¿Seguir?`)) return
            void wipeLocal().then(() => say('Datos descargados de nuevo'))
          }}>Volver a descargar</button>
        </div>
      </section>

      {viewer && (
        <section className="mv-card">
          <h2>Cuenta</h2>
          <div className="mv-set"><div>{viewer.name}<small>{viewer.email}</small></div></div>
          <div className="mv-set">
            <div>Borrar los datos del teléfono al salir<small>Recomendado si el teléfono no es tuyo.</small></div>
            <button type="button" role="switch" aria-checked={wipeOnLogout} aria-label="Borrar los datos al salir" className={`mv-switch${wipeOnLogout ? ' is-on' : ''}`} onClick={() => setWipeOnLogout(!wipeOnLogout)} />
          </div>
          <button type="button" className="mv-btn is-danger is-block" style={{ marginTop: 8 }} onClick={() => {
            if (s.changes.length && wipeOnLogout && !window.confirm(`Hay ${s.changes.length} cambio(s) sin enviar que se van a perder. ¿Salir igual?`)) return
            void logout(!wipeOnLogout)
          }}>Salir</button>
        </section>
      )}
    </div>
  )
}

function TimeRange({ label, from, to, onChange }: { label: string; from: string; to: string; onChange: (from: string, to: string) => void }) {
  return (
    <div className="mv-set" role="group" aria-label={label}>
      <div>Desde las<small>Hora de este equipo. Puede pasar la medianoche.</small></div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <input className="mv-time" type="time" aria-label="Desde" value={from} onChange={(e) => e.target.value && onChange(e.target.value, to)} />
        <span>a</span>
        <input className="mv-time" type="time" aria-label="Hasta" value={to} onChange={(e) => e.target.value && onChange(from, e.target.value)} />
      </div>
    </div>
  )
}
