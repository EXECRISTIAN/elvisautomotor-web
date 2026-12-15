// Conexión entre equipos: todos trabajan juntos y todos guardan todo.
// - Por internet: con el servicio "elvis-sync" (Cloudflare), si hay internet.
// - En el local, sin internet: con los programas centrales de las PC (http://<ip>:8787), por Wi-Fi o cable.
// Cada turno y la configuración llevan la hora del último cambio; al juntar, gana el más nuevo. Si falta un equipo,
// los demás siguen; cuando vuelve se pone al día solo. Si un central cambia de dirección IP, se lo vuelve a encontrar
// (por los datos compartidos, por internet o buscándolo en la red).
import { emptyDoc, exchange, merge, newId, put, resetVisits, type Doc, type Link, type SyncRequest } from './red/core'
import { Nube } from './red/nube'

export const PORT = 8787
const META = 'elvis-red'
const VISITS = 'elvis-totem-offline-visits'
const SETTINGS = 'elvis-totem-offline-settings'

/** Puente con la app de Android (no existe en un navegador común). */
export type ElvisApp = { localIp(): string; deviceName(): string; isTv(): boolean; setHosting(on: boolean): void; startDiscovery(): void; discovered(): string }
export const app = (): ElvisApp | null => (window as any).ElvisApp ?? null

type Stamp = { at: number; by: string; s: number; h: string }
type Central = { urls: string[]; url?: string; name?: string; ok?: number; fail?: number }
type Meta = { me: string; name: string; sala: string; epoch: string; seq: number; resetAt: number; st: Record<string, Stamp>; dev: Record<string, unknown>; links: Record<string, Link>; centrales: Record<string, Central> }

// ---------- Guardado ----------
const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch { return d } }
function hash(s: string) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) } return (h >>> 0).toString(36) + ':' + s.length }

const defaultName = () => {
  const a = app(); if (a) { try { return a.deviceName() } catch {} }
  const ua = navigator.userAgent
  return /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Celular Android' : 'Tablet o TV Android') : /iPhone|iPad/.test(ua) ? 'iPhone o iPad' : /Linux/.test(ua) ? 'PC Linux' : /Windows/.test(ua) ? 'PC Windows' : /Mac/.test(ua) ? 'Mac' : 'Equipo'
}
let meta: Meta = { me: newId('n-'), name: '', sala: '', epoch: newId('e'), seq: 0, resetAt: 0, st: {}, dev: {}, links: {}, centrales: {}, ...read<Partial<Meta>>(META, {}) }
if (!meta.name) meta.name = defaultName()
let metaTimer = 0
function saveMeta(now = false) {
  const w = () => { metaTimer = 0; try { localStorage.setItem(META, JSON.stringify(meta)) } catch {} }
  if (now) w(); else if (!metaTimer) metaTimer = window.setTimeout(w, 400)
}
saveMeta(true)

// ---------- Configuración compartida (lo de cada equipo no se copia) ----------
/** Opciones de cada aparato que no se copian a los demás: teclado en pantalla y pantalla completa. */
function shared(json: string) {
  try { const r = JSON.parse(json); delete r.keyboard; if (r.security) delete r.security.fullscreen; return JSON.stringify(r) } catch { return json }
}
function withMine(remote: string) {
  try {
    const r = JSON.parse(remote); const mine = read<any>(SETTINGS, null)
    if (!mine) return remote
    r.keyboard = mine.keyboard
    r.security = { ...r.security, fullscreen: mine.security?.fullscreen ?? false }
    return JSON.stringify(r)
  } catch { return remote }
}

// ---------- Documento en memoria (la verdad para sincronizar) ----------
function build(): Doc {
  const d: Doc = { epoch: meta.epoch, seq: meta.seq, resetAt: meta.resetAt, items: {} }
  const visits = new Map<string, unknown>(read<any[]>(VISITS, []).map((v) => [v.id, v]))
  const settings = localStorage.getItem(SETTINGS)
  for (const [k, s] of Object.entries(meta.st)) {
    let v: unknown
    if (k.startsWith('v:')) v = visits.get(k.slice(2))
    else if (k === 'settings') v = settings ? shared(settings) : undefined
    else v = meta.dev[k]
    if (v !== undefined) d.items[k] = { at: s.at, by: s.by, s: s.s, v }
  }
  return d
}
let doc = build()
const hashOf = (k: string, v: unknown) => (k === 'settings' ? hash(String(v)) : hash(JSON.stringify(v)))
/** Pasa el documento al guardado del equipo (turnos, configuración) y al registro de sellos. */
function commit(changed: string[]) {
  meta.epoch = doc.epoch; meta.seq = doc.seq; meta.resetAt = doc.resetAt
  let visits = false, settings = false, devs = false
  for (const k of changed) {
    const it = doc.items[k]
    if (!it) { delete meta.st[k]; delete meta.dev[k]; if (k.startsWith('v:')) visits = true; continue }
    meta.st[k] = { at: it.at, by: it.by, s: it.s, h: hashOf(k, it.v) }
    if (k.startsWith('v:')) visits = true
    else if (k === 'settings') settings = true
    else { meta.dev[k] = it.v; devs = true }
  }
  if (visits) {
    const list = Object.entries(doc.items).filter(([k]) => k.startsWith('v:')).map(([, it]) => it.v as any).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
    try { localStorage.setItem(VISITS, JSON.stringify(list)) } catch {}
    window.dispatchEvent(new Event('elvis-visits'))
  }
  if (settings && doc.items.settings) {
    try { localStorage.setItem(SETTINGS, withMine(String(doc.items.settings.v))) } catch {}
    window.dispatchEvent(new Event('elvis-settings'))
    window.dispatchEvent(new Event('elvis-settings-remote'))
  }
  if (devs) applyMyDevice()
  saveMeta()
}

/** Revisa lo que cambió en este equipo y lo sella como cambio propio. */
function scanLocal(replace = false) {
  const changed: string[] = []
  if (replace) { resetVisits(doc); for (const k of Object.keys(meta.st)) if (k.startsWith('v:')) changed.push(k) }
  for (const v of read<any[]>(VISITS, [])) {
    const k = 'v:' + v.id
    if (meta.st[k]?.h === hash(JSON.stringify(v))) continue
    if (put(doc, k, v, meta.me)) changed.push(k)
  }
  const st = localStorage.getItem(SETTINGS)
  if (st) { const sh = shared(st); if (meta.st.settings?.h !== hash(sh) && put(doc, 'settings', sh, meta.me)) changed.push('settings') }
  if (changed.length) commit(changed)
  return changed.length > 0
}

// ---------- Este equipo en la lista de equipos (nombre y qué muestra) ----------
export type DeviceInfo = { name: string; kind: 'navegador' | 'central'; muestra?: string; urls?: string[] }
export const myId = () => meta.me
export function devices(): [string, DeviceInfo & { at: number }][] {
  return Object.entries(doc.items).filter(([k]) => k.startsWith('dev:')).map(([k, it]) => [k.slice(4), { ...(it.v as DeviceInfo), at: it.at }])
}
export function setDevice(id: string, info: Partial<DeviceInfo>) {
  const k = 'dev:' + id
  const cur = (doc.items[k]?.v as DeviceInfo) ?? { name: id === meta.me ? meta.name : 'Equipo', kind: 'navegador' }
  if (put(doc, k, { ...cur, ...info }, meta.me)) { commit([k]); kick() }
}
function startOf() { try { return localStorage.getItem('elvis-start') || 'totem' } catch { return 'totem' } }
/** Lo que eligieron desde otro equipo (por ejemplo, desde el celular con el QR) se aplica acá. */
function applyMyDevice() {
  const it = doc.items['dev:' + meta.me]
  const v = it?.v as DeviceInfo | undefined
  if (!v) return
  if (v.name && v.name !== meta.name) { meta.name = v.name; saveMeta() }
  if (v.muestra && v.muestra !== startOf() && it!.by !== meta.me) {
    try { localStorage.setItem('elvis-start', v.muestra) } catch {}
    if (!location.hash || location.hash === '#' + startOf()) location.hash = v.muestra
    window.dispatchEvent(new Event('elvis-start'))
  }
}
/** Al elegir en este equipo qué muestra, se anota para que se vea desde los demás. */
export function noteStart(muestra: string) { if (meta.sala) setDevice(meta.me, { muestra, name: meta.name, kind: 'navegador' }) }

// ---------- Estado para la pantalla ----------
export type NetStatus = { ok: boolean; at: number; nube: { ok: boolean; at: number }; centrales: { id: string; name: string; url?: string; ok: boolean; at: number }[] }
export type NetConfig = { mode: 'solo' | 'red'; sala: string; name: string }
export const loadNet = (): NetConfig => ({ mode: meta.sala ? 'red' : 'solo', sala: meta.sala, name: meta.name })
let nube: Nube | null = null
export function netStatus(): NetStatus {
  const cs = Object.entries(meta.centrales).map(([id, c]) => ({ id, name: c.name || (doc.items['dev:' + id]?.v as DeviceInfo)?.name || 'PC', url: c.url, ok: !!c.ok && Date.now() - c.ok < 30_000, at: c.ok ?? 0 }))
  const n = { ok: !!nube?.ok, at: nube?.lastOk ?? 0 }
  return { ok: n.ok || cs.some((c) => c.ok), at: Math.max(n.at, ...cs.map((c) => c.at), 0), nube: n, centrales: cs }
}
const status = () => window.dispatchEvent(new Event('elvis-net-status'))

// ---------- Unirse a un local ----------
const VALID = /^[A-Za-z0-9_-]{8,64}$/
export const newSala = () => 'elvis-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('')
/** Une este equipo a un local (con su código). Lo que ya tenía este equipo se suma a lo del local. */
export function joinSala(sala: string, centralUrls: string[] = []) {
  if (!VALID.test(sala)) return false
  if (meta.sala !== sala) { meta.sala = sala; meta.links = {} }
  for (const u of centralUrls) addCentralUrl(u)
  setDevice(meta.me, { name: meta.name, kind: 'navegador', muestra: startOf() })
  saveMeta(true); restart()
  return true
}
export function leaveSala() { meta.sala = ''; meta.links = {}; saveMeta(true); restart() }
export function renameMe(name: string) { meta.name = name.trim() || defaultName(); saveMeta(); if (meta.sala) setDevice(meta.me, { name: meta.name }) }

function addCentralUrl(url: string, id?: string) {
  url = url.replace(/\/+$/, '')
  if (!/^https?:\/\//.test(url)) url = 'http://' + (url.includes(':') ? url : `${url}:${PORT}`)
  const key = id ?? 'url:' + url
  const c = (meta.centrales[key] ??= { urls: [] })
  if (!c.urls.includes(url)) c.urls.unshift(url)
  c.urls = c.urls.slice(0, 8)
  if (!id) void identify(url)
}
/** Pregunta a una dirección qué PC central es, para no tenerla dos veces en la lista. */
async function identify(url: string) {
  try {
    const h = await (await lanFetch(url + '/api/v2/hola', { ms: 3000 })).json()
    if (h.app !== 'elvis' || !h.id) return
    const old = meta.centrales['url:' + url]
    const c = (meta.centrales[h.id] ??= { urls: [] })
    c.name = h.name; c.urls = [...new Set([url, ...(h.urls ?? []), ...c.urls])].slice(0, 8)
    if (old?.ok) c.ok = old.ok
    delete meta.centrales['url:' + url]
    saveMeta(); ensureLoops(); status()
  } catch {}
}
/** Centrales que aparecen en los datos compartidos (cada central anuncia sus direcciones). */
function learnCentrales() {
  for (const [k, it] of Object.entries(doc.items)) {
    const v = it.v as DeviceInfo
    if (!k.startsWith('dev:') || v?.kind !== 'central') continue
    const id = k.slice(4)
    const c = (meta.centrales[id] ??= { urls: [] })
    c.name = v.name
    c.urls = [...new Set([...(v.urls ?? []), ...c.urls])].slice(0, 8)
    // La misma PC agregada antes a mano por su dirección: se junta con su ficha.
    for (const [kk, cc] of Object.entries(meta.centrales)) if (kk.startsWith('url:') && cc.urls.some((u) => c.urls.includes(u))) { if (cc.ok) c.ok = cc.ok; delete meta.centrales[kk] }
  }
}

// ---------- Hablar con un central del local ----------
const isLan = () => location.protocol === 'http:' || location.hostname === 'localhost'
/** Chrome deja que una página de internet hable con equipos del local solo si lo pide así (y la persona lo permite). */
async function lanFetch(url: string, init: RequestInit & { ms?: number } = {}) {
  const opts: any = { ...init, signal: init.signal ?? AbortSignal.timeout(init.ms ?? 4000) }
  if (!isLan()) opts.targetAddressSpace = 'local'
  return fetch(url, opts)
}
async function ask(url: string, req: SyncRequest, wait: boolean, signal?: AbortSignal) {
  const r = await lanFetch(url + '/api/v2/sync' + (wait ? '?esperar=1' : ''), { method: 'POST', body: JSON.stringify(req), headers: { 'Content-Type': 'application/json', 'X-Elvis-Sala': meta.sala }, signal: signal ?? AbortSignal.timeout(wait ? 25_000 : 5000) })
  if (r.status === 409) throw new Error('otro local')
  if (!r.ok) throw new Error('HTTP ' + r.status)
  return r.json()
}
const loops = new Map<string, { stop: () => void; poke: () => void }>()
function centralLoop(id: string) {
  let stopped = false, ctrl: AbortController | null = null, wake: (() => void) | null = null
  const poke = () => { ctrl?.abort(); wake?.() }
  const run = async () => {
    let backoff = 1000
    while (!stopped && meta.sala) {
      const c = meta.centrales[id]
      if (!c) break
      const link = (meta.links[id] ??= { epoch: '', sent: 0, got: 0 })
      let done = false
      for (const url of [...new Set([c.url, ...c.urls].filter(Boolean) as string[])]) {
        try {
          ctrl = new AbortController()
          // Si ya está al día, la pregunta queda esperando hasta que el central tenga algo nuevo (o hasta 20 s).
          const wait = !!c.ok && Object.keys(doc.items).every((k) => doc.items[k].s <= link.sent) && doc.resetAt <= meta.resetAt
          const { changed } = await exchange(doc, link, meta.me, (req) => ask(url, req, wait, ctrl!.signal))
          c.url = url; c.ok = Date.now(); c.fail = 0
          if (changed.length) { commit(changed); learnCentrales(); nube?.sync(); for (const [k, l] of loops) if (k !== id) l.poke() }
          saveMeta(); status(); done = true; backoff = 1000
          break
        } catch (e) {
          if ((e as Error).name === 'AbortError' && c.ok && Date.now() - c.ok < 30_000) { done = true; break }
          if ((e as Error).message === 'otro local') break
        }
      }
      if (!done) { c.fail = (c.fail ?? 0) + 1; status(); await new Promise<void>((ok) => { wake = ok; setTimeout(ok, backoff) }); wake = null; backoff = Math.min(15_000, backoff * 2) }
    }
  }
  void run()
  return { stop: () => { stopped = true; poke() }, poke }
}

// ---------- Buscar centrales en la red si no se encuentra ninguno (cambió la dirección IP) ----------
let lastScan = 0
async function scan() {
  if (!meta.sala || Date.now() - lastScan < 60_000) return
  if (Object.values(meta.centrales).some((c) => c.ok && Date.now() - c.ok < 30_000)) return
  lastScan = Date.now()
  const nets = new Set<string>()
  for (const c of Object.values(meta.centrales)) for (const u of c.urls) { const m = u.match(/^http:\/\/(\d+\.\d+\.\d+)\.\d+:(\d+)/); if (m) nets.add(m[1] + '|' + m[2]) }
  if (location.protocol === 'http:' && /^\d+\.\d+\.\d+\.\d+$/.test(location.hostname)) nets.add(location.hostname.split('.').slice(0, 3).join('.') + '|' + (location.port || '80'))
  for (const n of nets) {
    const [net, port] = n.split('|')
    for (let start = 1; start < 255; start += 32) {
      await Promise.all(Array.from({ length: Math.min(32, 255 - start) }, async (_, i) => {
        const url = `http://${net}.${start + i}:${port}`
        try {
          const h = await (await lanFetch(url + '/api/v2/hola', { ms: 1500 })).json()
          if (h.app === 'elvis' && (h.sala === meta.sala || !h.sala)) { addCentralUrl(url, h.id); meta.centrales[h.id].url = url; meta.centrales[h.id].name = h.name; ensureLoops() }
        } catch {}
      }))
    }
  }
  saveMeta()
}

// ---------- Arranque ----------
function ensureLoops() {
  learnCentrales()
  for (const id of Object.keys(meta.centrales)) if (!loops.has(id)) loops.set(id, centralLoop(id))
  for (const [id, l] of loops) if (!meta.centrales[id]) { l.stop(); loops.delete(id) }
}
function restart() {
  for (const l of loops.values()) l.stop()
  loops.clear(); nube?.close(); nube = null
  if (!meta.sala) { status(); return }
  nube = new Nube(meta.sala, meta.me, () => doc, (keys) => { commit(keys); learnCentrales(); ensureLoops(); for (const l of loops.values()) l.poke() }, status)
  nube.link = (meta.links.nube ??= nube.link)
  ensureLoops(); status()
}
function kick() { void nube?.sync(); for (const l of loops.values()) l.poke() }

export function startSync() {
  // Abierto desde el QR "Sumar un equipo": #sala=<código>&c=<central>,<central>
  const m = location.hash.match(/^#sala=([A-Za-z0-9_-]{8,64})(?:&c=([^&]*))?/)
  if (m) { joinSala(m[1], m[2] ? decodeURIComponent(m[2]).split(',').filter(Boolean) : []); history.replaceState(null, '', location.pathname + '#' + startOf()) }
  // Abierto desde un central (http://<ip>:8787): ese central se usa siempre y, si no hay local elegido, se toma el suyo.
  if (location.protocol === 'http:') {
    void lanFetch(location.origin + '/api/v2/hola', { ms: 3000 }).then((r) => r.json()).then((h) => {
      if (h.app !== 'elvis') return
      addCentralUrl(location.origin, h.id); meta.centrales[h.id].name = h.name
      if (!meta.sala && h.sala) joinSala(h.sala)
      else ensureLoops()
    }).catch(() => {})
  }
  scanLocal()
  restart()
  window.setInterval(() => { if (scanLocal()) kick(); void scan() }, 3000)
  window.addEventListener('online', () => restart())
}

// ---------- Emparejar por QR ----------
const NUBE_URL = 'https://elvis-sync.execomar.workers.dev'
/** Donde dejar o buscar el código del local: internet y cada central conocido (o el que sirve esta página). */
function pairTargets() {
  const t: string[] = [NUBE_URL + '/par/']
  const cs = new Set<string>()
  for (const c of Object.values(meta.centrales)) for (const u of [c.url, ...c.urls]) if (u) cs.add(u)
  if (location.protocol === 'http:' && location.port === String(PORT)) cs.add(location.origin)
  for (const u of cs) t.push(u + '/api/v2/par/')
  return t
}
/** En el celular: le pasa el código del local al equipo nuevo (por internet y por los centrales del local). */
export async function pairSend(dev: string, info: { nombre: string; muestra: string }) {
  if (!meta.sala) joinSala(newSala())
  setDevice(dev, { name: info.nombre, muestra: info.muestra, kind: 'navegador' })
  const urls = Object.values(meta.centrales).flatMap((c) => c.urls).slice(0, 8)
  const body = JSON.stringify({ sala: meta.sala, nombre: info.nombre, muestra: info.muestra, centrales: urls })
  const r = await Promise.allSettled(pairTargets().map((u) => (u.startsWith(NUBE_URL) ? fetch(u + encodeURIComponent(dev), { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(6000) }) : lanFetch(u + encodeURIComponent(dev), { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, ms: 4000 })).then((x) => { if (!x.ok) throw new Error() })))
  return r.some((x) => x.status === 'fulfilled')
}
/** En el equipo nuevo: pregunta si ya escanearon su QR. Si sí, se une al local y toma el nombre y lo que muestra. */
export async function pairPoll(): Promise<boolean> {
  const dev = meta.me
  for (const u of pairTargets()) {
    try {
      const r = await (u.startsWith(NUBE_URL) ? fetch(u + encodeURIComponent(dev), { signal: AbortSignal.timeout(5000), cache: 'no-store' }) : lanFetch(u + encodeURIComponent(dev), { ms: 3000 }))
      const p = await r.json() as { sala?: string; nombre?: string; muestra?: string; centrales?: string[] }
      if (!p.sala || !VALID.test(p.sala)) continue
      if (p.nombre) meta.name = p.nombre
      joinSala(p.sala, p.centrales ?? [])
      if (p.muestra) { try { localStorage.setItem('elvis-start', p.muestra) } catch {}; setDevice(meta.me, { muestra: p.muestra }) }
      return true
    } catch {}
  }
  return false
}
/** Link de esta página (para los QR). Si se abrió como archivo, no sirve para otros equipos. */
export function pageLink() { return location.protocol === 'file:' ? '' : location.origin + location.pathname }

/** Los cambios de turnos y configuración de este equipo salen al instante. */
export async function pushVisits(_visits: unknown[], replace = false) { if (scanLocal(replace)) kick() }
export async function pushSettings(_json: string) { if (scanLocal()) kick() }
/** Para pruebas y para la pantalla de Conexión. */
export const _debug = () => ({ meta, doc, merge })
void emptyDoc
export const salaOf = () => meta.sala
