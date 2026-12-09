// @ts-nocheck: tipos de Cloudflare Workers (se compila aparte con esbuild).
// Servicio en internet "elvis-sync" (Cloudflare Workers + Durable Objects).
// Cada local tiene su "sala" (un código largo que solo conocen sus equipos). La sala guarda una copia de todos
// los datos y es un compañero más: los equipos que entran por el link de Tweakmark se sincronizan acá cuando hay
// internet. Además pasa el código de la sala a un equipo nuevo que se empareja escaneando su QR.
import { answer, emptyDoc, type Doc, type Item, type SyncRequest } from './core'

type Env = { SALA: DurableObjectNamespace; PAR: DurableObjectNamespace }
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '600' }
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
const VALID = /^[A-Za-z0-9_-]{8,64}$/

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
    const [, kind, id, rest] = url.pathname.split('/')
    if (url.pathname === '/' || url.pathname === '/hola') return json({ app: 'elvis-sync', ok: true })
    if (!id || !VALID.test(id)) return json({ error: 'Código inválido' }, 400)
    if (kind === 'sala') return env.SALA.get(env.SALA.idFromName(id)).fetch(req)
    if (kind === 'par') return env.PAR.get(env.PAR.idFromName(id)).fetch(req)
    void rest
    return json({ error: 'No existe' }, 404)
  },
}

/** Una sala: los datos de un local. */
export class Sala {
  private doc: Doc | null = null
  constructor(private state: DurableObjectState) {}
  private async load() {
    if (this.doc) return this.doc
    const meta = await this.state.storage.get<{ epoch: string; seq: number; resetAt: number }>('meta')
    const doc = emptyDoc()
    if (meta) Object.assign(doc, meta)
    const items = await this.state.storage.list<Item>({ prefix: 'i:' })
    for (const [k, v] of items) doc.items[k.slice(2)] = v
    if (!meta) await this.state.storage.put('meta', { epoch: doc.epoch, seq: doc.seq, resetAt: doc.resetAt })
    return (this.doc = doc)
  }
  private async handle(r: SyncRequest) {
    const doc = await this.load()
    const before = new Set(Object.keys(doc.items))
    const { res, changed } = answer(doc, r)
    if (changed.length || r.changes.resetAt) {
      const put: Record<string, Item> = {}
      for (const k of changed) if (doc.items[k]) put['i:' + k]= doc.items[k]
      const gone = changed.filter((k) => !doc.items[k] && before.has(k)).map((k) => 'i:' + k)
      // De a 128 claves por escritura (límite de Durable Objects).
      const entries = Object.entries(put)
      for (let i = 0; i < entries.length; i += 128) await this.state.storage.put(Object.fromEntries(entries.slice(i, i + 128)))
      for (let i = 0; i < gone.length; i += 128) await this.state.storage.delete(gone.slice(i, i + 128))
      await this.state.storage.put('meta', { epoch: doc.epoch, seq: doc.seq, resetAt: doc.resetAt })
    }
    return { res, changed }
  }
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url)
    if (url.pathname.endsWith('/ws')) {
      if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'Se espera WebSocket' }, 426)
      const pair = new WebSocketPair()
      this.state.acceptWebSocket(pair[1])
      return new Response(null, { status: 101, webSocket: pair[0] })
    }
    if (url.pathname.endsWith('/sync') && req.method === 'POST') {
      const { res, changed } = await this.handle(await req.json())
      if (changed.length) this.tell(null)
      return json(res)
    }
    if (url.pathname.endsWith('/equipos')) return json({ conectados: this.state.getWebSockets().length })
    return json({ error: 'No existe' }, 404)
  }
  /** Avisa a todos los conectados (menos al que hizo el cambio) que hay algo nuevo. */
  private tell(except: WebSocket | null) {
    for (const ws of this.state.getWebSockets()) if (ws !== except) { try { ws.send('{"t":"hay"}') } catch {} }
  }
  async webSocketMessage(ws: WebSocket, msg: string | ArrayBuffer) {
    let m: { t: string; id: number; req: SyncRequest }
    try { m = JSON.parse(typeof msg === 'string' ? msg : new TextDecoder().decode(msg)) } catch { return }
    if (m.t !== 'sync') return
    try {
      const { res, changed } = await this.handle(m.req)
      ws.send(JSON.stringify({ t: 'sync', id: m.id, res }))
      if (changed.length) this.tell(ws)
    } catch (e) { ws.send(JSON.stringify({ t: 'error', id: m.id, error: String((e as Error).message) })) }
  }
  async webSocketClose(ws: WebSocket) { try { ws.close() } catch {} }
}

/** Emparejar por QR: el celular deja el código de la sala para un equipo nuevo, que lo busca acá. Dura 10 minutos. */
export class Par {
  constructor(private state: DurableObjectState) {}
  async fetch(req: Request): Promise<Response> {
    if (req.method === 'POST') {
      const { sala, nombre, muestra, centrales } = await req.json() as { sala: string; nombre?: string; muestra?: string; centrales?: string[] }
      if (!VALID.test(sala)) return json({ error: 'Código inválido' }, 400)
      await this.state.storage.put('par', { sala, nombre, muestra, centrales: (centrales ?? []).slice(0, 8), at: Date.now() })
      return json({ ok: true })
    }
    const p = await this.state.storage.get<{ sala: string; nombre?: string; muestra?: string; at: number }>('par')
    if (!p || Date.now() - p.at > 600_000) return json({ sala: '' })
    await this.state.storage.delete('par')
    return json(p)
  }
}
