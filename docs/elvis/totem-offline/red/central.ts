// Programa central para una PC del local (Linux o Windows, con Node 18 o más nuevo).
//   node elvis-central.mjs            (puerto 8787)
// - Sirve el tótem en http://<ip-de-la-pc>:8787 (y en http://localhost:8787 para la misma PC).
// - Guarda todos los turnos y la configuración en ~/.elvis-central/datos.json.
// - Busca otros centrales en la misma red (Wi-Fi o cable) y se sincroniza con ellos: todos son iguales.
//   Si uno se apaga, los demás siguen; cuando vuelve, se pone al día solo aunque haya cambiado de dirección IP.
// - Si hay internet, también se sincroniza con el servicio en internet (para los equipos que entran por Tweakmark).
import http from 'node:http'
import dgram from 'node:dgram'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { answer, emptyDoc, exchange, newId, put, type Doc, type Link, type SyncRequest, type SyncResponse } from './core'
import { Nube, NUBE } from './nube'

const PORT = Number(process.env.ELVIS_PUERTO || 8787)
// Puerto fijo para encontrarse (igual en todos los centrales, aunque cada uno use otro puerto web).
const UDP = Number(process.env.ELVIS_UDP || 47878)
const DIR = process.env.ELVIS_DATOS || path.join(os.homedir(), '.elvis-central')
const HERE = path.dirname(fileURLToPath(import.meta.url))
const CLOUD = process.env.ELVIS_NUBE ?? NUBE
fs.mkdirSync(DIR, { recursive: true })

type Config = { id: string; name: string; sala: string; links: Record<string, Link> }
const read = <T,>(f: string, d: T): T => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) } catch { return d } }
const write = (f: string, v: unknown) => { const p = path.join(DIR, f); fs.writeFileSync(p + '.tmp', JSON.stringify(v)); fs.renameSync(p + '.tmp', p) }
const cfg: Config = { id: newId('pc-'), name: os.hostname(), sala: '', links: {}, ...read<Partial<Config>>('config.json', {}) }
let doc: Doc = read<Doc>('datos.json', emptyDoc())
let dirty = false
const saveCfg = () => write('config.json', cfg)
saveCfg()
setInterval(() => { if (dirty) { dirty = false; write('datos.json', doc) } }, 1000)
const log = (...a: unknown[]) => console.log(new Date().toLocaleTimeString(), ...a)

/** Direcciones de esta PC en la red (cambian si el router le da otra IP). */
function myUrls() {
  const out: string[] = []
  for (const list of Object.values(os.networkInterfaces())) for (const i of list ?? []) if (i.family === 'IPv4' && !i.internal) out.push(`http://${i.address}:${PORT}`)
  return out.sort()
}
/** Se anuncia en los datos compartidos: así cualquier equipo encuentra esta PC aunque cambie de IP. */
function announce() {
  if (!cfg.sala) return
  if (put(doc, 'dev:' + cfg.id, { name: cfg.name, kind: 'central', urls: myUrls() }, cfg.id)) { dirty = true; changed() }
}

// --- Compañeros (otros centrales) ---
type Peer = { id: string; urls: string[]; url?: string; ok: number; busy: boolean }
const peers = new Map<string, Peer>()
function learn(id: string, urls: string[]) {
  if (!id || id === cfg.id) return
  const p = peers.get(id) ?? { id, urls: [], ok: 0, busy: false }
  p.urls = [...new Set([...urls, ...p.urls])].slice(0, 8)
  peers.set(id, p)
}
/** Los centrales que aparecen en los datos compartidos (los anunció otro central, la nube o un navegador). */
function learnFromDoc() {
  for (const [k, it] of Object.entries(doc.items)) if (k.startsWith('dev:') && (it.v as any)?.kind === 'central') learn(k.slice(4), (it.v as any).urls ?? [])
}
async function post(url: string, body: unknown, ms = 4000): Promise<any> {
  const r = await fetch(url, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', 'X-Elvis-Sala': cfg.sala }, signal: AbortSignal.timeout(ms) })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  return r.json()
}
async function syncPeer(p: Peer) {
  if (p.busy || !cfg.sala) return
  p.busy = true
  const link = (cfg.links[p.id] ??= { epoch: '', sent: 0, got: 0 })
  // Primero la dirección que funcionó la última vez; si no, las demás.
  for (const url of [...new Set([p.url, ...p.urls].filter(Boolean) as string[])]) {
    try {
      const { changed } = await exchange(doc, link, cfg.id, (req) => post(url + '/api/v2/sync', req))
      if (p.url !== url) log('Conectado con', p.id, 'en', url)
      p.url = url; p.ok = Date.now()
      if (changed.length) { dirty = true; changed.length && changedLocal(changed) }
      saveCfg()
      break
    } catch { /* probar la siguiente dirección */ }
  }
  p.busy = false
}
setInterval(() => { learnFromDoc(); for (const p of peers.values()) void syncPeer(p) }, 2000)

// --- Descubrimiento en la red: cada 3 s cada central grita "acá estoy" y escucha a los demás ---
const udp = dgram.createSocket({ type: 'udp4', reuseAddr: true })
udp.on('message', (buf, rinfo) => {
  try {
    const m = JSON.parse(String(buf))
    if (m.app !== 'elvis' || m.id === cfg.id) return
    if (!cfg.sala && m.sala) { cfg.sala = m.sala; saveCfg(); log('Se unió a la sala', m.sala, 'de', m.name); startCloud() }
    if (m.sala !== cfg.sala) return
    learn(m.id, [`http://${rinfo.address}:${m.port}`])
  } catch {}
})
udp.on('error', (e) => log('Búsqueda en la red no disponible:', e.message))
udp.bind(UDP, () => { try { udp.setBroadcast(true) } catch {} })
function broadcasts() {
  const out = new Set(['255.255.255.255'])
  for (const list of Object.values(os.networkInterfaces())) for (const i of list ?? []) {
    if (i.family !== 'IPv4' || i.internal) continue
    const ip = i.address.split('.').map(Number), mask = i.netmask.split('.').map(Number)
    out.add(ip.map((b, k) => (b & mask[k]) | (~mask[k] & 255)).join('.'))
  }
  return [...out]
}
setInterval(() => {
  announce()
  const msg = Buffer.from(JSON.stringify({ app: 'elvis', id: cfg.id, name: cfg.name, sala: cfg.sala, port: PORT }))
  for (const b of broadcasts()) udp.send(msg, UDP, b, () => {})
}, 3000)

// --- Internet ---
let nube: Nube | null = null
function startCloud() {
  if (nube || !cfg.sala || !CLOUD) return
  const WS = (globalThis as any).WebSocket
  if (!WS) { log('Este Node no trae WebSocket (usá Node 22 o más nuevo) : sin sincronización por internet'); return }
  nube = new Nube(cfg.sala, cfg.id, () => doc, (keys) => { dirty = true; changedLocal(keys) }, () => log(nube?.ok ? 'Conectado a internet' : 'Sin internet: sigue en la red del local'), { url: CLOUD, WS })
  nube.link = (cfg.links['nube'] ??= nube.link)
}

// --- Avisos a los navegadores que esperan cambios (respuesta larga) ---
const waiting = new Set<() => void>()
function changed() { for (const f of waiting) f(); waiting.clear(); void nube?.sync(); for (const p of peers.values()) void syncPeer(p) }
function changedLocal(_keys: string[]) { for (const f of waiting) f(); waiting.clear(); void nube?.sync() }

// --- Emparejar por QR sin internet: el celular deja la sala para un equipo nuevo ---
const pairs = new Map<string, { sala: string; nombre?: string; muestra?: string; centrales?: string[]; at: number }>()

// --- Servidor ---
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, X-Elvis-Sala', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Private-Network': 'true', 'Access-Control-Max-Age': '600' }
const json = (res: http.ServerResponse, code: number, v: unknown) => { res.writeHead(code, { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(v)) }
const body = (req: http.IncomingMessage) => new Promise<string>((ok, bad) => { let s = ''; req.setEncoding('utf8'); req.on('data', (c) => { s += c; if (s.length > 60e6) req.destroy() }); req.on('end', () => ok(s)); req.on('error', bad) })
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' }

http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://x')
  try {
    if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end() }
    if (url.pathname === '/api/v2/hola') return json(res, 200, { app: 'elvis', id: cfg.id, name: cfg.name, sala: cfg.sala, urls: myUrls() })
    if (url.pathname === '/api/v2/sync' && req.method === 'POST') {
      const sala = String(req.headers['x-elvis-sala'] || '')
      if (!sala) return json(res, 400, { error: 'Falta la sala' })
      if (!cfg.sala) { cfg.sala = sala; saveCfg(); log('Se unió a la sala', sala); startCloud() }
      if (sala !== cfg.sala) return json(res, 409, { error: 'Este central es de otro local', sala: cfg.sala })
      const r: SyncRequest = JSON.parse(await body(req))
      // Respuesta larga: si no hay nada nuevo, espera hasta 20 s a que algo cambie (los navegadores se enteran al instante).
      if (url.searchParams.get('esperar') && !Object.keys(r.changes.items).length && r.epoch === doc.epoch && r.got === doc.seq && r.changes.resetAt <= doc.resetAt) {
        await new Promise<void>((ok) => { const t = setTimeout(ok, 20_000); waiting.add(() => { clearTimeout(t); ok() }); req.on('close', () => { clearTimeout(t); ok() }) })
      }
      const { res: out, changed: ch } = answer(doc, r)
      if (ch.length) { dirty = true; changed() }
      if (r.from?.startsWith('pc-')) learn(r.from, [])
      const known = [...peers.values()].filter((p) => p.url).map((p) => ({ id: p.id, name: '', urls: [p.url!], at: p.ok }))
      return json(res, 200, { ...out, peers: [{ id: cfg.id, name: cfg.name, urls: myUrls(), at: Date.now() }, ...known] } satisfies SyncResponse)
    }
    if (url.pathname.startsWith('/api/v2/par/')) {
      const dev = decodeURIComponent(url.pathname.slice(12))
      if (req.method === 'POST') {
        const { sala, nombre, muestra, centrales } = JSON.parse(await body(req))
        if (!/^[A-Za-z0-9_-]{8,64}$/.test(String(sala))) return json(res, 400, { error: 'Código inválido' })
        pairs.set(dev, { sala, nombre, muestra, centrales, at: Date.now() }); return json(res, 200, { ok: true })
      }
      const p = pairs.get(dev)
      if (!p || Date.now() - p.at > 600_000) return json(res, 200, { sala: '' })
      pairs.delete(dev)
      return json(res, 200, { ...p, centrales: [...new Set([...(p.centrales ?? []), ...myUrls()])] })
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'No permitido' })
    // Archivos del tótem (index.html y lo que haya al lado de este programa en "publico").
    let file = path.normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '')
    if (!file || file.endsWith('/')) file += 'index.html'
    const full = path.join(HERE, 'publico', file)
    if (!full.startsWith(path.join(HERE, 'publico')) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) return json(res, 404, { error: 'No existe' })
    res.writeHead(200, { ...CORS, 'Content-Type': TYPES[path.extname(full)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' })
    fs.createReadStream(full).pipe(res)
  } catch (e) { json(res, 500, { error: String((e as Error).message) }) }
}).listen(PORT, () => {
  log(`Central "${cfg.name}" listo. Abrí el tótem en:`)
  log('  http://localhost:' + PORT)
  for (const u of myUrls()) log('  ' + u)
  log(cfg.sala ? 'Local (sala): ' + cfg.sala : 'Todavía sin local: se une solo al primero que se conecte o al escanear el QR.')
  startCloud(); announce()
})
process.on('SIGINT', () => { if (dirty) write('datos.json', doc); process.exit(0) })
process.on('SIGTERM', () => { if (dirty) write('datos.json', doc); process.exit(0) })
