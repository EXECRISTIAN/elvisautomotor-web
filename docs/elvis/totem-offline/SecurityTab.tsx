import { useMemo, useState } from 'react'
import qrcode from 'qrcode-generator'
import { Check, Download, KeyRound, Maximize, ShieldCheck, Upload } from 'lucide-react'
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

export function SecurityTab({ s, up, Toggle }: { s: Settings; up: (p: Partial<Settings>) => void; Toggle: any }) {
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

  return <>
    <h2>Contraseña de Configuraciones</h2>
    <p className="cfg-hint">Si está activada, para entrar a Configuraciones hay que poner la contraseña. Al salir de Configuraciones se vuelve a bloquear.</p>
    <Toggle label="Pedir contraseña" hint={sec.hash ? 'Contraseña de 4 a 8 números' : 'Al activarla vas a elegir la contraseña'} on={sec.lock && !!sec.hash} set={(v: boolean) => (v ? (sec.hash ? set({ lock: true }) : setMode('new1')) : set({ lock: false }))} />
    {sec.hash && <button className="cfg-ghost sec-btn" onClick={() => setMode('new1')}><KeyRound /> Cambiar contraseña</button>}

    <h2>Código de respaldo (Google Authenticator)</h2>
    <p className="cfg-hint">Si alguien se olvida la contraseña, puede entrar con el código de 6 números que muestra la aplicación en su celular. Funciona sin internet.</p>
    <Toggle label="Permitir entrar con el código de la aplicación" hint={sec.totp ? 'Activado y vinculado a un celular' : 'Al activarlo vas a escanear un código QR'} on={sec.totp} set={(v: boolean) => (v ? (setSecret(newTotpSecret()), setMode('totp')) : set({ totp: false, totpSecret: '' }))} />
    {sec.totp && <p className="sec-ok"><ShieldCheck /> Vinculado. Para usar otro celular, apagalo y volvé a activarlo.</p>}

    <h2>Menú de navegación</h2>
    <p className="cfg-hint">El botón redondo de la esquina de abajo a la derecha, que lleva al Tótem, la Pantalla de turnos, Recepción y Configuraciones.</p>
    <Toggle label="Ocultar el botón del menú" hint={sec.hideMenu ? 'Oculto. Para que aparezca: mantené apretada esa esquina 20 segundos.' : 'Así los clientes no lo ven ni lo tocan'} on={sec.hideMenu} set={(v: boolean) => set({ hideMenu: v })} />
    <Toggle label="Bloquear el menú con la contraseña" hint={sec.hash ? 'Para abrir el menú hay que poner la contraseña o el código de la aplicación' : 'Primero activá "Pedir contraseña" (arriba)'} on={sec.lockMenu && !!sec.hash} set={(v: boolean) => { if (!v) set({ lockMenu: false }); else if (sec.hash) set({ lockMenu: true, lock: true }); else setMode('new1') }} />
    {!sec.lock && sec.totp && <p className="cfg-warn"><Check /> El código de respaldo solo sirve cuando "Pedir contraseña" está activado.</p>}
    <BackupSection />
  </>
}

/** Todo lo guardado por el tótem en este navegador (configuración, temas, lugares; opcional los turnos). */
function BackupSection() {
  const [withVisits, setWithVisits] = useState(false)
  const [msg, setMsg] = useState('')
  const download = () => {
    const data: Record<string, string> = {}
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith('elvis') && (withVisits || !k.includes('visits'))) data[k] = localStorage.getItem(k)! }
    const blob = new Blob([JSON.stringify({ app: 'elvis-totem', at: new Date().toISOString(), data }, null, 1)], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `elvis-totem-config-${new Date().toISOString().slice(0, 10)}.json`; a.click()
    setMsg('Listo: se descargó el archivo.')
  }
  const load = async (f?: File) => {
    if (!f) return
    try {
      const j = JSON.parse(await f.text()); if (j.app !== 'elvis-totem' || !j.data) throw 0
      if (!confirm('Esto reemplaza la configuración de este equipo por la del archivo. ¿Seguir?')) return
      for (const [k, v] of Object.entries(j.data)) localStorage.setItem(k, String(v))
      location.reload()
    } catch { setMsg('Ese archivo no es una copia del tótem.') }
  }
  return <>
    <h2>Copia de la configuración</h2>
    <p className="cfg-hint">Descargá un archivo con todo lo que configuraste (temas, colores, logo, fondos, sonidos, lugares, textos) para guardarlo o pasarlo a otro equipo.</p>
    <label className="cfg-pick"><input type="checkbox" checked={withVisits} onChange={(e) => setWithVisits(e.target.checked)} /> <span>Incluir también los turnos</span></label>
    <div className="cfg-grid">
      <button className="cfg-primary" onClick={download}><Download /> Descargar copia</button>
      <label className="cfg-file"><Upload /> Cargar una copia<input type="file" accept="application/json,.json" hidden onChange={(e) => load(e.target.files?.[0])} /></label>
    </div>
    {msg && <p className="cfg-hint">{msg}</p>}
  </>
}
