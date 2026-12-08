import { useEffect, useState } from 'react'
import { Check, MonitorSmartphone, RefreshCw, Server, Smartphone, Wifi, WifiOff } from 'lucide-react'
import { app, loadNet, netStatus, PORT, saveNet, type NetMode } from './sync'

const MODES: { key: NetMode; label: string; hint: string; icon: typeof Wifi }[] = [
  { key: 'solo', label: 'Solo este equipo', hint: 'No se conecta con nadie. Los turnos quedan solo acá.', icon: Smartphone },
  { key: 'host', label: 'Principal', hint: 'Guarda los turnos y la configuración. Los demás equipos se conectan a este.', icon: Server },
  { key: 'client', label: 'Conectado a otro equipo', hint: 'Usa los turnos y la configuración del Principal.', icon: MonitorSmartphone },
]

export function NetTab() {
  const [net, setNet] = useState(loadNet())
  const [manual, setManual] = useState(net.host)
  const [found, setFound] = useState<{ name: string; host: string }[]>([])
  const [, tick] = useState(0)
  const a = app()
  useEffect(() => {
    const r = () => tick((n) => n + 1)
    window.addEventListener('elvis-net-status', r)
    const t = window.setInterval(() => { try { setFound(JSON.parse(a?.discovered() || '[]')) } catch {} }, 1000)
    a?.startDiscovery()
    return () => { window.removeEventListener('elvis-net-status', r); window.clearInterval(t) }
  }, [a])
  const pick = (mode: NetMode, host = net.host) => { const c = { mode, host }; setNet(c); saveNet(c) }
  const st = netStatus()
  const ip = a?.localIp() || ''
  const secs = st.at ? Math.round((Date.now() - st.at) / 1000) : null

  return <>
    <h2>Conexión por Wi-Fi</h2>
    <p className="cfg-hint">Los equipos del local (tótem, celulares, tablets y teles) comparten los turnos y la configuración por la red Wi-Fi, sin internet. Elegí uno como Principal y conectá los demás a ese.</p>
    <div className="cfg-grid net-modes">
      {MODES.map((m) => {
        const Icon = m.icon
        const disabled = m.key === 'host' && !a
        return (
          <button key={m.key} className={`cfg-pick net-mode${net.mode === m.key ? ' on' : ''}`} disabled={disabled} onClick={() => pick(m.key)}>
            <span className="cfg-pick-main"><span className="cfg-radio">{net.mode === m.key && <Check />}</span><Icon /><span>{m.label}<small>{disabled ? 'Solo con la app de Android' : m.hint}</small></span></span>
          </button>
        )
      })}
    </div>

    {net.mode !== 'solo' && <div className={`net-status ${st.ok ? 'ok' : 'bad'}`}>
      {st.ok ? <Wifi /> : <WifiOff />}
      <span><b>{st.ok ? 'Conectado' : 'Sin conexión'}</b><small>{st.ok ? `Al día · hace ${secs ?? 0} s` : net.mode === 'client' && !net.host ? 'Elegí el equipo Principal abajo' : 'Revisá que los equipos estén en la misma red Wi-Fi'}</small></span>
    </div>}

    {net.mode === 'host' && <>
      <h2>Para conectar otros equipos</h2>
      <div className="net-address"><small>Dirección de este equipo</small><b>{ip ? `${ip}:${PORT}` : 'Sin Wi-Fi'}</b></div>
      <p className="cfg-hint">En otro equipo con la app: Configuraciones → Conexión → "Conectado a otro equipo" (aparece solo en la lista). En una Smart TV, computadora o celular sin la app: abrí el navegador y escribí <b>http://{ip || 'esta-dirección'}:{PORT}</b>.</p>
    </>}

    {net.mode === 'client' && <>
      <h2>Equipo Principal</h2>
      {a && <>
        <p className="cfg-hint">Equipos encontrados en la red:</p>
        {found.length === 0 && <p className="net-searching"><RefreshCw /> Buscando…</p>}
        <div className="cfg-grid">
          {found.map((f) => (
            <button key={f.host} className={`cfg-pick${net.host === f.host ? ' on' : ''}`} onClick={() => { setManual(f.host); pick('client', f.host) }}>
              <span className="cfg-pick-main"><span className="cfg-radio">{net.host === f.host && <Check />}</span><span>{f.name}<small>{f.host}</small></span></span>
            </button>
          ))}
        </div>
      </>}
      <label className="cfg-field"><span>O escribí la dirección (la muestra el Principal)</span>
        <input inputMode="decimal" placeholder={`192.168.0.10:${PORT}`} value={manual} onChange={(e) => setManual(e.target.value.trim())} />
      </label>
      <button className="cfg-primary net-connect" disabled={!manual} onClick={() => pick('client', manual)}><Check /> Conectar</button>
    </>}
  </>
}
