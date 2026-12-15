import { useEffect, useMemo, useState } from 'react'
import qrcode from 'qrcode-generator'
import { Check, Cloud, CloudOff, Pencil, QrCode, Server, Smartphone, Wifi, WifiOff, X } from 'lucide-react'
import { devices, joinSala, leaveSala, loadNet, myId, netStatus, newSala, pageLink, pairPoll, pairSend, PORT, renameMe, setDevice, salaOf } from './sync'

const SHOWS: [string, string][] = [['totem', 'Tótem'], ['pantalla', 'Pantalla de turnos'], ['recepcion', 'Recepción'], ['configuraciones', 'Configuraciones']]
const showName = (k?: string) => SHOWS.find(([s]) => s === k)?.[1] ?? 'Tótem'
const ago = (t: number) => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'recién' : s < 3600 ? `hace ${Math.round(s / 60)} min` : s < 86400 ? `hace ${Math.round(s / 3600)} h` : `hace ${Math.round(s / 86400)} días` }

function useNet() {
  const [, tick] = useState(0)
  useEffect(() => {
    const r = () => tick((n) => n + 1)
    window.addEventListener('elvis-net-status', r); window.addEventListener('elvis-visits', r)
    const t = window.setInterval(r, 5000)
    return () => { window.removeEventListener('elvis-net-status', r); window.removeEventListener('elvis-visits', r); window.clearInterval(t) }
  }, [])
  return { net: loadNet(), st: netStatus() }
}

/** Un código QR dibujado acá mismo (no necesita internet). */
export function Qr({ text, label }: { text: string; label: string }) {
  const svg = useMemo(() => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }) }, [text])
  return <div className="net-qr" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />
}

/** Configuraciones › Conexión: cómo está conectado este equipo y la lista de equipos del local. */
export function NetTab({ onQr }: { onQr: () => void }) {
  const { net, st } = useNet()
  const [name, setName] = useState(net.name)
  const [editing, setEditing] = useState(false)
  const [addr, setAddr] = useState('')
  const list = devices().filter(([, d]) => d.kind !== 'central').sort((a, b) => b[1].at - a[1].at)
  const me = myId()

  return <>
    <h2>Conexión entre equipos</h2>
    <p className="cfg-hint">Todos los equipos del local (tótem, celulares, tablets, teles y computadoras) comparten los turnos y la configuración. Trabajan juntos y todos guardan todo: si uno se apaga o se desconecta, los demás siguen igual, y cuando vuelve se pone al día solo, aunque haya cambiado de dirección.</p>

    <button className="cfg-row net-qr-row" onClick={onQr}><span className="cfg-row-icon"><QrCode /></span><span className="cfg-row-text"><b>Conectarse por QR</b><small>Sumar este equipo, o uno nuevo, escaneando un código con la cámara del celular</small></span></button>

    {net.mode === 'solo' ? <>
      <div className="net-status bad"><WifiOff /><span><b>Este equipo trabaja solo</b><small>Los turnos quedan solo acá hasta que lo conectes con los demás.</small></span></div>
      <button className="cfg-primary" onClick={() => joinSala(newSala())}><Check /> Empezar el grupo del local con este equipo</button>
      <p className="cfg-hint">Después, en cada equipo, usá «Conectarse por QR». Si ya hay un grupo en otro equipo, no toques este botón: escaneá el QR desde ese equipo.</p>
    </> : <>
      <div className={`net-status ${st.ok ? 'ok' : 'bad'}`}>{st.ok ? <Wifi /> : <WifiOff />}<span><b>{st.ok ? 'Conectado con los demás' : 'Buscando a los demás…'}</b><small>{st.ok ? `Al día · ${ago(st.at)}` : 'Mientras tanto este equipo sigue funcionando y guarda todo. Se pone al día solo cuando vuelva la conexión.'}</small></span></div>

      <h3 className="net-sub">Caminos de conexión</h3>
      <div className="net-paths">
        <div className={`net-path ${st.nube.ok ? 'ok' : ''}`}>{st.nube.ok ? <Cloud /> : <CloudOff />}<span><b>Por internet</b><small>{st.nube.ok ? 'Funcionando' : 'Sin internet ahora (no hace falta si hay una PC central en el local)'}</small></span></div>
        {st.centrales.map((c) => <div key={c.id} className={`net-path ${c.ok ? 'ok' : ''}`}><Server /><span><b>PC central: {c.name}</b><small>{c.ok ? `En el Wi-Fi o cable del local · ${c.url?.replace(/^https?:\/\//, '')}` : c.at ? `No responde · última vez ${ago(c.at)}` : 'Buscándola en la red…'}</small></span></div>)}
        {!st.centrales.length && <p className="cfg-hint">Sin PC central. Con internet alcanza; para que siga funcionando cuando se corta internet, instalá el programa central en una PC del local.</p>}
      </div>

      <h3 className="net-sub">Este equipo</h3>
      {editing ? <div className="net-manual">
        <input aria-label="Nombre de este equipo" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { renameMe(name); setEditing(false) } }} />
        <button className="cfg-primary net-connect" onClick={() => { renameMe(name); setEditing(false) }}><Check /> Guardar</button>
      </div> : <button className="cfg-row" onClick={() => { setName(net.name); setEditing(true) }}><span className="cfg-row-icon"><Smartphone /></span><span className="cfg-row-text"><b>{net.name}</b><small>Nombre con el que lo ven los demás · tocá para cambiarlo</small></span><Pencil className="cfg-chev" /></button>}

      <h3 className="net-sub">Equipos del local</h3>
      <p className="cfg-hint">Desde acá podés cambiar qué muestra cada equipo; el cambio le llega solo.</p>
      <div className="net-devs">
        {list.map(([id, d]) => <div key={id} className="net-dev">
          <span className="net-dev-name"><b>{d.name}{id === me ? ' (este)' : ''}</b><small>Último cambio {ago(d.at)}</small></span>
          <select aria-label={`Qué muestra ${d.name}`} value={d.muestra ?? 'totem'} onChange={(e) => setDevice(id, { muestra: e.target.value })}>
            {SHOWS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>)}
      </div>

      <h3 className="net-sub">Agregar una PC central por su dirección</h3>
      <p className="cfg-hint">Casi nunca hace falta: las PC centrales se encuentran solas. Usalo si una no aparece (la dirección la muestra el programa central al abrirse, por ejemplo <code>192.168.0.10:{PORT}</code>).</p>
      <div className="net-manual">
        <input aria-label="Dirección de la PC central" inputMode="url" placeholder={`Ej.: 192.168.0.10:${PORT}`} value={addr} onChange={(e) => setAddr(e.target.value.trim())} onKeyDown={(e) => { if (e.key === 'Enter' && addr) { joinSala(salaOf(), [addr]); setAddr('') } }} />
        <button className="cfg-primary net-connect" disabled={!addr} onClick={() => { joinSala(salaOf(), [addr]); setAddr('') }}><Check /> Agregar</button>
      </div>

      <button className="cfg-reset net-leave" onClick={() => { if (confirm('¿Desconectar este equipo del grupo del local? Va a trabajar solo, con lo que tiene guardado.')) leaveSala() }}><X /> Desconectar este equipo</button>
    </>}
  </>
}

/** Configuraciones › Conexión › Conectarse por QR. */
export function QrTab() {
  const { net } = useNet()
  const link = pageLink()
  const [state, setState] = useState<'' | 'esperando' | 'listo'>('')
  // Mientras se muestra el QR de este equipo, pregunta cada 2 s si ya lo escanearon.
  useEffect(() => {
    if (state !== 'esperando') return
    let stop = false
    const loop = async () => { while (!stop) { if (await pairPoll()) { setState('listo'); return } await new Promise((r) => setTimeout(r, 2000)) } }
    void loop()
    const t = setTimeout(() => { stop = true; setState('') }, 10 * 60_000)
    return () => { stop = true; clearTimeout(t) }
  }, [state])
  const centrales = netStatus().centrales.filter((c) => c.url).map((c) => c.url!)
  const joinLink = link && net.sala ? `${link}#sala=${net.sala}${centrales.length ? '&c=' + encodeURIComponent(centrales.join(',')) : ''}` : ''

  if (!link) return <>
    <h2>Conectarse por QR</h2>
    <div className="net-status bad"><WifiOff /><span><b>Abriste la página como archivo</b><small>Para usar los QR, abrí el tótem desde su link de internet (Tweakmark) o desde la PC central (http://dirección-de-la-pc:{PORT}).</small></span></div>
  </>

  return <>
    <h2>Conectarse por QR</h2>
    {net.mode === 'solo' || state ? <>
      <h3 className="net-sub">Conectar este equipo</h3>
      {state === 'listo' ? <div className="net-status ok"><Check /><span><b>¡Listo! Este equipo ya está conectado</b><small>Ya comparte los turnos y la configuración con los demás.</small></span></div> : state === 'esperando' ? <>
        <ol className="net-steps">
          <li>Abrí la cámara de un celular que ya esté conectado (o de cualquier celular, si es el primero).</li>
          <li>Apuntá a este código y tocá el link que aparece.</li>
          <li>En el celular elegí el nombre y qué muestra este equipo, y tocá <b>Conectar</b>.</li>
        </ol>
        <Qr text={`${link}#unir=${myId()}`} label="Código QR para conectar este equipo" />
        <p className="net-searching"><Wifi /> Esperando que lo escaneen…</p>
      </> : <button className="cfg-primary" onClick={() => setState('esperando')}><QrCode /> Mostrar el QR de este equipo</button>}
    </> : null}

    {net.mode !== 'solo' && joinLink && <>
      <h3 className="net-sub">Sumar un celular u otro equipo</h3>
      <p className="cfg-hint">Escaneá este código con la cámara del otro equipo y abrí el link: queda conectado al grupo del local. Sirve para celulares y tablets; en una tele o una PC sin cámara, mostrá el QR en esa pantalla (botón «Conectarse por QR» de allá) y escanealo con tu celular.</p>
      <Qr text={joinLink} label="Código QR para sumar otro equipo" />
      <p className="cfg-hint net-warn">Este código da acceso a los turnos del local: no lo compartas fuera del negocio.</p>
      {!state && <button className="cfg-row" onClick={() => setState('esperando')}><span className="cfg-row-icon"><QrCode /></span><span className="cfg-row-text"><b>Mostrar el QR de este equipo</b><small>Para cambiarlo de grupo desde un celular</small></span></button>}
    </>}
  </>
}

/** Lo que se ve en el celular al escanear el QR de un equipo nuevo (#unir=<equipo>). */
export function PairScreen({ dev }: { dev: string }) {
  const [nombre, setNombre] = useState('Tótem')
  const [muestra, setMuestra] = useState('totem')
  const [st, setSt] = useState<'' | 'enviando' | 'ok' | 'error'>('')
  const go = async () => { setSt('enviando'); setSt((await pairSend(dev, { nombre: nombre.trim() || 'Equipo', muestra })) ? 'ok' : 'error') }
  return <div className="cfg net-pair">
    <div className="cfg-body"><div className="cfg-page">
      <h2>Conectar un equipo nuevo</h2>
      {st === 'ok' ? <>
        <div className="net-status ok"><Check /><span><b>¡Listo!</b><small>En unos segundos el otro equipo queda conectado y muestra «{showName(muestra)}».</small></span></div>
        <a className="cfg-primary" href={'#' + (localStorage.getItem('elvis-start') || 'totem')}>Volver</a>
      </> : <>
        <p className="cfg-hint">Elegí cómo se llama el equipo que tiene el QR y qué va a mostrar.</p>
        <label className="net-field"><span>Nombre del equipo</span><input value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} /></label>
        <div className="cfg-grid">
          {SHOWS.slice(0, 3).map(([k, l]) => <button key={k} className={`cfg-pick${muestra === k ? ' on' : ''}`} onClick={() => setMuestra(k)}><span className="cfg-pick-main"><span className="cfg-radio">{muestra === k && <Check />}</span><span>{l}</span></span></button>)}
        </div>
        {st === 'error' && <div className="net-status bad"><WifiOff /><span><b>No se pudo avisar al equipo</b><small>Hace falta internet, o estar en el mismo Wi-Fi que la PC central. Probá de nuevo.</small></span></div>}
        <button className="cfg-primary" disabled={st === 'enviando'} onClick={go}><Check /> {st === 'enviando' ? 'Conectando…' : 'Conectar'}</button>
      </>}
    </div></div>
  </div>
}
