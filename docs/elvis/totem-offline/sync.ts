// Conexión entre equipos por Wi-Fi (misma red del local).
// Un equipo es el "Principal": la app de Android guarda ahí los turnos y la configuración y los sirve en
// http://<su-ip>:8787. Los demás (otro celular, tablet, Google TV o una Smart TV con navegador) se conectan a él,
// mandan cada cambio al instante y cada segundo y medio traen lo nuevo. Sin internet y sin servidores externos.

export type NetMode = 'solo' | 'host' | 'client'
export type NetConfig = { mode: NetMode; host: string }
export type NetStatus = { ok: boolean; at: number; error?: string }

const CFG = 'elvis-net'
const VISITS = 'elvis-totem-offline-visits'
const SETTINGS = 'elvis-totem-offline-settings'
export const PORT = 8787

/** Puente con la app de Android (no existe en un navegador común). */
export type ElvisApp = { localIp(): string; deviceName(): string; isTv(): boolean; setHosting(on: boolean): void; startDiscovery(): void; discovered(): string }
export const app = (): ElvisApp | null => (window as any).ElvisApp ?? null

/** La página la sirve un equipo Principal (se abrió desde http://ip:8787 en un navegador o en la app). */
const servedByHost = () => location.protocol === 'http:' && location.port === String(PORT)
const isOwnServer = () => servedByHost() && (location.hostname === '127.0.0.1' || location.hostname === 'localhost')

export function loadNet(): NetConfig {
  try { const c = JSON.parse(localStorage.getItem(CFG) || 'null'); if (c?.mode) return c } catch {}
  // Abierta desde la dirección de otro equipo (ej. el navegador de una Smart TV): se conecta sola a ese equipo.
  if (servedByHost() && !isOwnServer()) return { mode: 'client', host: location.host }
  return { mode: 'solo', host: '' }
}
export function saveNet(c: NetConfig) {
  try { localStorage.setItem(CFG, JSON.stringify(c)) } catch {}
  app()?.setHosting(c.mode === 'host')
  lastRev = -1
  window.dispatchEvent(new Event('elvis-net'))
}

function base(c = loadNet()): string | null {
  if (c.mode === 'host') return isOwnServer() ? location.origin : `http://127.0.0.1:${PORT}`
  if (c.mode === 'client' && c.host) return 'http://' + (c.host.includes(':') ? c.host : `${c.host}:${PORT}`)
  return null
}

let status: NetStatus = { ok: false, at: 0 }
export const netStatus = () => status
function setStatus(s: NetStatus) { status = s; window.dispatchEvent(new Event('elvis-net-status')) }

let lastRev = -1
let lastSettings = ''

async function call(path: string, body?: unknown) {
  const b = base(); if (!b) return null
  const r = await fetch(b + path, body === undefined ? { cache: 'no-store' } : { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain' } })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  return r.json()
}

/** Opciones de cada aparato que no se copian a los demás: pantalla completa y teclado en pantalla
 *  (el celular de recepción no tiene por qué ir a pantalla completa porque el tótem sí). */
function keepDeviceOptions(remote: string) {
  try {
    const r = JSON.parse(remote); const mine = JSON.parse(localStorage.getItem(SETTINGS) || 'null')
    if (!mine) return remote
    r.keyboard = mine.keyboard
    r.security = { ...r.security, fullscreen: mine.security?.fullscreen ?? false }
    return JSON.stringify(r)
  } catch { return remote }
}

/** Aplica lo que vino del Principal sin volver a mandarlo. */
function apply(state: { rev: number; visits: unknown[]; settings: string | null }) {
  lastRev = state.rev
  const v = JSON.stringify(state.visits ?? [])
  if (localStorage.getItem(VISITS) !== v) { try { localStorage.setItem(VISITS, v) } catch {} window.dispatchEvent(new Event('elvis-visits')) }
  if (state.settings && state.settings !== lastSettings && keepDeviceOptions(state.settings) !== localStorage.getItem(SETTINGS)) {
    lastSettings = state.settings
    try { localStorage.setItem(SETTINGS, keepDeviceOptions(state.settings)) } catch {}
    window.dispatchEvent(new Event('elvis-settings'))
    window.dispatchEvent(new Event('elvis-settings-remote'))
  }
  setStatus({ ok: true, at: Date.now() })
}

export async function pushVisits(visits: unknown[], replace = false) {
  if (!base()) return
  try { apply(await call('/api/visits' + (replace ? '?replace=1' : ''), visits)) } catch (e) { setStatus({ ok: false, at: status.at, error: String(e) }) }
}
export async function pushSettings(json: string) {
  if (!base()) return
  lastSettings = json
  try { apply(await call('/api/settings', json)) } catch (e) { setStatus({ ok: false, at: status.at, error: String(e) }) }
}

async function poll() {
  if (!base()) return
  try {
    const s = await call('/api/state?since=' + lastRev)
    if (s && s.rev !== lastRev) {
      // Primera vez como Principal con el servidor vacío: sube lo que ya había en este equipo.
      if (loadNet().mode === 'host' && s.rev === 0 && s.settings == null) {
        const v = JSON.parse(localStorage.getItem(VISITS) || '[]'); const st = localStorage.getItem(SETTINGS)
        if (st) await pushSettings(st)
        if (v.length) return void (await pushVisits(v))
      }
      apply(s)
    } else setStatus({ ok: true, at: Date.now() })
  } catch (e) { setStatus({ ok: false, at: status.at, error: String(e) }) }
}

export function startSync() {
  app()?.setHosting(loadNet().mode === 'host')
  void poll()
  window.setInterval(() => void poll(), 1500)
  window.addEventListener('elvis-net', () => void poll())
}
