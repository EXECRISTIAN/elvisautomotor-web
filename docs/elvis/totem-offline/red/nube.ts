// Conexión con el servicio en internet (Cloudflare "elvis-sync") por WebSocket: una sola conexión abierta,
// avisos al instante cuando otro equipo cambia algo y reconexión sola si se corta. La usan el navegador y el central.
import { exchange, type Doc, type Link, type SyncRequest, type SyncResponse } from './core'

/** Dirección del servicio en internet. */
export const NUBE = 'https://elvis-sync.execomar.workers.dev'

type Msg = { t: 'sync'; id: number; res: SyncResponse } | { t: 'hay' } | { t: 'par'; sala: string } | { t: 'error'; id?: number; error: string }

export class Nube {
  private ws: WebSocket | null = null
  private wait = new Map<number, (r: SyncResponse | Error) => void>()
  private n = 0
  private retry = 1000
  private timer: ReturnType<typeof setTimeout> | null = null
  private stopped = false
  ok = false
  lastOk = 0
  link: Link = { epoch: '', sent: 0, got: 0 }
  constructor(
    private sala: string,
    private me: string,
    private doc: () => Doc,
    private onChanged: (keys: string[]) => void,
    private onStatus: () => void,
    private extra: { url?: string; WS?: typeof WebSocket } = {},
  ) { this.open() }

  private url() { return (this.extra.url ?? NUBE).replace(/^http/, 'ws') + '/sala/' + encodeURIComponent(this.sala) + '/ws?equipo=' + encodeURIComponent(this.me) }
  private open() {
    if (this.stopped) return
    const W = this.extra.WS ?? WebSocket
    let ws: WebSocket
    try { ws = new W(this.url()) } catch { return this.later() }
    this.ws = ws
    ws.onopen = () => { this.retry = 1000; this.ok = true; this.lastOk = Date.now(); this.onStatus(); void this.sync() }
    ws.onmessage = (e) => {
      let m: Msg; try { m = JSON.parse(String(e.data)) } catch { return }
      this.lastOk = Date.now()
      if (m.t === 'sync') { this.wait.get(m.id)?.(m.res); this.wait.delete(m.id) }
      else if (m.t === 'hay') void this.sync()
      else if (m.t === 'error' && m.id !== undefined) { this.wait.get(m.id)?.(new Error(m.error)); this.wait.delete(m.id) }
    }
    ws.onclose = ws.onerror = () => {
      if (this.ws !== ws) return
      this.ws = null; this.ok = false; this.onStatus()
      for (const f of this.wait.values()) f(new Error('cerrado'))
      this.wait.clear(); this.later()
    }
  }
  private later() {
    if (this.stopped || this.timer) return
    this.timer = setTimeout(() => { this.timer = null; this.open() }, this.retry)
    this.retry = Math.min(30_000, this.retry * 2)
  }
  private busy = false
  private again = false
  /** Manda lo nuevo y trae lo nuevo. Si ya hay un intercambio en curso, se hace otro apenas termine. */
  async sync() {
    if (!this.ws || this.ws.readyState !== 1) return
    if (this.busy) { this.again = true; return }
    this.busy = true
    try {
      const { changed } = await exchange(this.doc(), this.link, this.me, (req: SyncRequest) => new Promise((ok, bad) => {
        const id = ++this.n
        const t = setTimeout(() => { this.wait.delete(id); bad(new Error('sin respuesta')) }, 15_000)
        this.wait.set(id, (r) => { clearTimeout(t); r instanceof Error ? bad(r) : ok(r) })
        this.ws!.send(JSON.stringify({ t: 'sync', id, req }))
      }))
      this.lastOk = Date.now()
      if (changed.length) this.onChanged(changed)
    } catch { /* se reintenta con el próximo aviso o al reconectar */ }
    this.busy = false
    if (this.again) { this.again = false; void this.sync() }
  }
  close() { this.stopped = true; if (this.timer) clearTimeout(this.timer); try { this.ws?.close() } catch {} }
}
