import { useMemo, useState } from 'react'
import qrcode from 'qrcode-generator'
import { Check, Download, KeyRound, ListOrdered, Maximize, ShieldCheck, Upload, Users } from 'lucide-react'
import { loadVisits } from './actions-offline'
import { pushSettings, pushVisits } from './sync'
import { loadSettings } from './settings'
import { TOTEM_REASONS } from '@/features/totem/options'
import { checkTotp, hashPassword, newSalt, newTotpSecret, otpauthUrl } from './lock'
import { PinPad } from './PinPad'
import type { Settings } from './settings'

export function enterFullscreen() {
  const el = document.documentElement as any
  if (document.fullscreenElement) return
  ;(el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.())?.catch?.(() => {})
}

function Qr({ text }: { text: string }) {
  const svg = useMemo(() => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }) }, [text])
  return <div className="sec-qr" dangerouslySetInnerHTML={{ __html: svg }} />
}

export function SecurityTab({ s, up, Toggle, part = 'security' }: { s: Settings; up: (p: Partial<Settings>) => void; Toggle: any; part?: 'security' | 'menu' | 'data' }) {
  const sec = s.security
  const set = (p: Partial<Settings['security']>) => up({ security: { ...sec, ...p } })
  const [mode, setMode] = useState<null | 'new1' | 'new2' | 'totp'>(null)
  const [first, setFirst] = useState('')
  const [secret, setSecret] = useState('')

  if (mode === 'new1') return <div className="sec-modal"><PinPad key="new1" title="Nueva contraseña" hint="Elegí entre 4 y 8 números." onCancel={() => setMode(null)} onSubmit={(c) => { setFirst(c); setMode('new2') }} /></div>
  if (mode === 'new2') return <div className="sec-modal"><PinPad key="new2" title="Repetí la contraseña" onCancel={() => setMode(null)} onSubmit={(c) => {
    if (c !== first) { setMode('new1'); return 'No coinciden. Empezá de nuevo.' }
    const salt = newSalt(); set({ lock: true, salt, hash: hashPassword(c, salt) }); setMode(null)
  }} /></div>
  if (mode === 'totp') return (
    <div className="sec-modal">
      <div className="sec-totp">
        <h2>Código de respaldo</h2>
        <p className="cfg-hint">1. Abrí Google Authenticator (o Microsoft Authenticator, Authy…) y tocá <b>+</b> → <b>Escanear código QR</b>.</p>
        <Qr text={otpauthUrl(secret)} />
        <p className="cfg-hint">¿No podés escanear? Elegí "Ingresar clave de configuración" y escribí:</p>
        <code className="sec-secret">{secret.match(/.{1,4}/g)?.join(' ')}</code>
        <p className="cfg-hint">2. Escribí abajo el código de 6 números que te muestra la aplicación.</p>
      </div>
      <PinPad title="Código de la aplicación" minLen={6} maxLen={6} onCancel={() => setMode(null)} onSubmit={(c) => {
        if (!checkTotp(secret, c)) return 'Ese código no coincide. Fijate que la hora del equipo y del celular estén bien.'
        set({ totp: true, totpSecret: secret }); setMode(null)
      }} />
    </div>
  )

  if (part === 'data') return <BackupSection />
  // El mismo ajuste aparece en Este equipo y en Seguridad (es uno solo: cambiarlo en un lugar lo cambia en el otro).
  const hideMenu = <>
    <Toggle label="Ocultar el botón del menú" hint={sec.hideMenu ? 'Oculto en el Tótem y la Pantalla de turnos (acá y en Recepción se sigue viendo). Para que aparezca ahí: mantené apretada esa esquina ' + (sec.revealSeconds ?? 20) + ' segundos.' : 'En el Tótem y la Pantalla de turnos, así los clientes no lo ven ni lo tocan'} on={sec.hideMenu} set={(v: boolean) => set({ hideMenu: v })} />
    {sec.hideMenu && <div className="sec-secs" role="group" aria-label="Segundos para que aparezca">
      <span>Mantener apretado</span>
      {[5, 10, 15, 20, 25, 30].map((n) => <button key={n} type="button" className={(sec.revealSeconds ?? 20) === n ? 'on' : ''} onClick={() => set({ revealSeconds: n })}>{n} s</button>)}
    </div>}
  </>
  if (part === 'menu') return <>
    <h2>Botón del menú</h2>
    <p className="cfg-hint">El botón ☰ de la esquina de abajo a la derecha, que lleva al Tótem, la Pantalla de turnos, Recepción y Configuraciones.</p>
    {hideMenu}
  </>

  return <>
    <h2>Contraseña de Configuraciones</h2>
    <p className="cfg-hint">Si está activada, para entrar a Configuraciones hay que poner la contraseña. Al salir se vuelve a bloquear.</p>
    <Toggle label="Pedir contraseña" hint={sec.hash ? 'Contraseña de 4 a 8 números' : 'Al activarla vas a elegir la contraseña'} on={sec.lock && !!sec.hash} set={(v: boolean) => (v ? (sec.hash ? set({ lock: true }) : setMode('new1')) : set({ lock: false, lockMenu: false }))} />
    {sec.hash && <button className="cfg-ghost sec-btn" onClick={() => setMode('new1')}><KeyRound /> Cambiar contraseña</button>}

    <h2>Código de respaldo (Google Authenticator)</h2>
    <p className="cfg-hint">Si alguien se olvida la contraseña, puede entrar con el código de 6 números que muestra la aplicación en su celular. Funciona sin internet.</p>
    <Toggle label="Permitir entrar con el código de la aplicación" hint={sec.totp ? 'Activado y vinculado a un celular' : 'Al activarlo vas a escanear un código QR'} on={sec.totp} set={(v: boolean) => (v ? (setSecret(newTotpSecret()), setMode('totp')) : set({ totp: false, totpSecret: '' }))} />
    {sec.totp && <p className="sec-ok"><ShieldCheck /> Vinculado. Para usar otro celular, apagalo y volvé a activarlo.</p>}

    <h2>Botón del menú</h2>
    <p className="cfg-hint">El botón ☰ de la esquina, que lleva al Tótem, la Pantalla de turnos, Recepción y Configuraciones. Ocultarlo es el mismo ajuste que está en Este equipo.</p>
    {hideMenu}
    <Toggle label="Bloquear el menú con la contraseña" hint={sec.lock && sec.hash ? 'Para abrir el menú hay que poner la contraseña o el código de la aplicación' : 'Primero activá "Pedir contraseña" (arriba)'} on={sec.lockMenu && sec.lock && !!sec.hash} set={(v: boolean) => { if (!v) set({ lockMenu: false }); else if (sec.hash) set({ lockMenu: true, lock: true }); else setMode('new1') }} />
    {!sec.lock && sec.totp && <p className="cfg-warn"><Check /> El código de respaldo solo sirve cuando "Pedir contraseña" está activado.</p>}
  </>
}

const STATUS: Record<string, string> = { waiting: 'Esperando', attending: 'En atención', done: 'Atendido', left: 'Se fue' }
const fecha = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('es-AR') : '')
function save(name: string, text: string, type: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click()
}
/** CSV que Excel abre bien en español (separado por ; y con acentos). */
function csv(rows: (string | number)[][]) {
  return '\ufeff' + rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n')
}
const today = () => new Date().toISOString().slice(0, 10)

/** Descargar clientes, turnos y la configuración; y volver a cargar una copia. */
function BackupSection() {
  const [msg, setMsg] = useState('')
  const visits = loadVisits()
  const reason = (k: string) => loadSettings().layout.buttons.find((b) => b.key === k)?.label ?? TOTEM_REASONS.find((r) => r.key === k)?.label ?? k
  const turnos = () => {
    save(`turnos-${today()}.csv`, csv([['Código', 'Nombre', 'DNI', 'Celular', 'Motivo', 'Auto', 'Estado', 'Llegó', 'Llamado', 'Lugar'],
      ...visits.map((v) => [v.code, v.name, v.dni ?? '', v.phone ?? '', reason(v.reason), v.vehicle, STATUS[v.status] ?? v.status, fecha(v.createdAt), fecha(v.calledAt), v.location])]), 'text/csv')
    setMsg(`Se descargaron ${visits.length} turnos.`)
  }
  const clientes = () => {
    const by = new Map<string, { name: string; dni: string; phone: string; vehicle: string; n: number; first: string; last: string; reasons: Set<string> }>()
    for (const v of visits) {
      if (!v.name?.trim() && !v.dni && !v.phone) continue
      // La misma persona: por DNI, si no por celular, si no por nombre.
      const k = v.dni ? 'd' + v.dni : v.phone ? 'p' + v.phone : 'n' + v.name.trim().toLowerCase(); const c = by.get(k) ?? { name: v.name.trim(), dni: '', phone: '', vehicle: '', n: 0, first: v.createdAt, last: v.createdAt, reasons: new Set() }
      c.n++; if (v.vehicle) c.vehicle = v.vehicle; if (v.dni) c.dni = v.dni; if (v.phone) c.phone = v.phone; if (v.name?.trim()) c.name = v.name.trim(); c.reasons.add(reason(v.reason))
      if (v.createdAt < c.first) c.first = v.createdAt; if (v.createdAt > c.last) c.last = v.createdAt
      by.set(k, c)
    }
    const list = [...by.values()].sort((a, b) => (a.last < b.last ? 1 : -1))
    save(`clientes-${today()}.csv`, csv([['Nombre', 'DNI', 'Celular', 'Auto', 'Visitas', 'Motivos', 'Primera visita', 'Última visita'], ...list.map((c) => [c.name, c.dni, c.phone, c.vehicle, c.n, [...c.reasons].join(', '), fecha(c.first), fecha(c.last)])]), 'text/csv')
    setMsg(`Se descargaron ${list.length} clientes (los que dejaron algún dato).`)
  }
  const copia = () => {
    const data: Record<string, string> = {}
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith('elvis')) data[k] = localStorage.getItem(k)! }
    save(`elvis-totem-copia-${today()}.json`, JSON.stringify({ app: 'elvis-totem', at: new Date().toISOString(), data }), 'application/json')
    setMsg('Se descargó la copia completa (configuración y turnos).')
  }
  const load = async (f?: File) => {
    if (!f) return
    try {
      const j = JSON.parse(await f.text()); if (j.app !== 'elvis-totem' || !j.data) throw 0
      if (!confirm('Esto reemplaza la configuración y los turnos de este equipo por los del archivo. ¿Seguir?')) return
      // La conexión Wi-Fi, el lugar elegido y qué muestra son de cada equipo: no se copian.
      for (const [k, v] of Object.entries(j.data)) if (k !== 'elvis-net' && k !== 'elvis-place' && k !== 'elvis-start') localStorage.setItem(k, String(v))
      // Conectado por Wi-Fi: la copia se manda también al Principal (si no, él le volvería a pasar su configuración).
      const st = localStorage.getItem('elvis-totem-offline-settings'); const vs = localStorage.getItem('elvis-totem-offline-visits')
      if (st) await pushSettings(st)
      if (vs) await pushVisits(JSON.parse(vs), true)
      location.reload()
    } catch { setMsg('Ese archivo no es una copia del tótem.') }
  }
  const Item = ({ icon: I, title, hint, onClick }: { icon: typeof Download; title: string; hint: string; onClick: () => void }) => (
    <button className="cfg-pick bk-item" onClick={onClick}><span className="cfg-pick-main"><I /><span>{title}<small>{hint}</small></span></span></button>
  )
  return <>
    <h2>Descargar datos</h2>
    <p className="cfg-hint">Los archivos de clientes y turnos se abren con Excel o Google Sheets.</p>
    <div className="cfg-grid bk-grid">
      <Item icon={Users} title="Clientes" hint="Nombre, DNI, celular, auto y visitas · Excel" onClick={clientes} />
      <Item icon={ListOrdered} title="Turnos" hint={`${visits.length} ${visits.length === 1 ? "turno" : "turnos"} con estado, horarios y lugar · Excel`} onClick={turnos} />
      <Item icon={Download} title="Copia completa" hint="Configuración del programa y turnos, para guardar o pasar a otro equipo" onClick={copia} />
      <label className="cfg-pick bk-item"><span className="cfg-pick-main"><Upload /><span>Cargar una copia<small>Reemplaza todo por lo de un archivo de copia</small></span></span>
        <input type="file" accept="application/json,.json" hidden onChange={(e) => load(e.target.files?.[0])} /></label>
    </div>
    {msg && <p className="cfg-hint bk-msg"><Check /> {msg}</p>}
  </>
}
