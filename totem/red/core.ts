// Núcleo de la sincronización entre equipos ("todos son centrales"). Lo usan igual el navegador, el programa
// central de la PC (Node) y el servicio en internet (Cloudflare). No depende de nada del navegador.
//
// Cada equipo guarda TODOS los datos. Cada cosa (un turno, la configuración, un equipo) lleva la hora en que se
// cambió ("at") y quién la cambió ("by"); al juntar datos de dos equipos gana el cambio más nuevo.
// Para no mandar todo cada vez, cada equipo numera sus cambios ("seq") y a cada compañero le pide solo los
// cambios desde el último número que ya recibió. Si un compañero empezó de cero (otra "época"), se pide todo.

export type Stamp = { at: number; by: string }
export type Item = Stamp & { s: number; v: unknown }
export type Doc = {
  /** Identidad de este almacén: cambia si se borra todo, para que los compañeros pidan todo de nuevo. */
  epoch: string
  seq: number
  /** Turnos, configuración ("settings") y equipos ("dev:<id>"), cada uno con su sello. */
  items: Record<string, Item>
  /** "Borrar todos los turnos": lo anterior a esta hora no vuelve. */
  resetAt: number
}
export type Changes = { epoch: string; seq: number; resetAt: number; items: Record<string, Omit<Item, 's'>> }

export const newId = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
export const emptyDoc = (): Doc => ({ epoch: newId('e'), seq: 0, items: {}, resetAt: 0 })

const newer = (a: Stamp, b: Stamp) => a.at > b.at || (a.at === b.at && a.by > b.by)

/** Cambio hecho en este equipo. La hora nunca va para atrás respecto de lo guardado (relojes desparejos). */
export function put(doc: Doc, key: string, v: unknown, by: string, now = Date.now()) {
  const cur = doc.items[key]
  if (cur && JSON.stringify(cur.v) === JSON.stringify(v)) return false
  const at = Math.max(now, (cur?.at ?? 0) + 1)
  doc.items[key] = { at, by, s: ++doc.seq, v }
  return true
}

/** Une cambios que llegaron de otro equipo. Devuelve las claves que cambiaron acá. */
export function merge(doc: Doc, ch: Changes): string[] {
  const changed: string[] = []
  if (ch.resetAt > doc.resetAt) {
    doc.resetAt = ch.resetAt
    for (const [k, it] of Object.entries(doc.items)) if (k.startsWith('v:') && it.at <= doc.resetAt) { delete doc.items[k]; changed.push(k) }
  }
  for (const [k, it] of Object.entries(ch.items)) {
    if (k.startsWith('v:') && it.at <= doc.resetAt) continue
    const cur = doc.items[k]
    if (!cur || newer(it, cur)) { doc.items[k] = { at: it.at, by: it.by, v: it.v, s: ++doc.seq }; changed.push(k) }
  }
  return changed
}

/** Cambios de este equipo desde el número "since" (lo que el compañero todavía no tiene). */
export function since(doc: Doc, n: number): Changes {
  const items: Changes['items'] = {}
  for (const [k, it] of Object.entries(doc.items)) if (it.s > n) items[k] = { at: it.at, by: it.by, v: it.v }
  return { epoch: doc.epoch, seq: doc.seq, resetAt: doc.resetAt, items }
}

/** "Borrar todos los turnos" en todos los equipos. */
export function resetVisits(doc: Doc, now = Date.now()) {
  doc.resetAt = Math.max(now, doc.resetAt + 1)
  for (const k of Object.keys(doc.items)) if (k.startsWith('v:')) delete doc.items[k]
  doc.seq++
}

/** Lo que cada lado recuerda de un compañero: hasta qué número le mandó y hasta cuál recibió. */
export type Link = { epoch: string; sent: number; got: number }

/**
 * Un intercambio con un compañero (petición): manda lo nuevo de acá y recibe lo nuevo de allá.
 * "ask" hace el envío real (HTTP, WebSocket…) y devuelve la respuesta del compañero.
 */
export async function exchange(doc: Doc, link: Link, me: string, ask: (req: SyncRequest) => Promise<SyncResponse>) {
  const changed: string[] = []
  let res: SyncResponse | null = null
  // Dos vueltas como máximo: si el compañero empezó de cero (otra época), en la segunda le mandamos todo.
  for (let round = 0; round < 2; round++) {
    const req: SyncRequest = { from: me, epoch: link.epoch, got: link.got, changes: since(doc, link.sent) }
    res = await ask(req)
    changed.push(...merge(doc, res.changes))
    const restarted = !!link.epoch && link.epoch !== res.changes.epoch
    link.epoch = res.changes.epoch
    link.got = res.changes.seq
    if (restarted && link.sent > 0) { link.sent = 0; continue }
    link.sent = req.changes.seq
    break
  }
  return { changed, res: res! }
}
export type SyncRequest = { from: string; epoch: string; got: number; changes: Changes }
export type SyncResponse = { changes: Changes; peers?: PeerInfo[] }
/** Un equipo central conocido (para encontrarlo aunque cambie de dirección). */
export type PeerInfo = { id: string; name: string; urls: string[]; at: number }

/** Lado que responde (el central o el servicio en internet). */
export function answer(doc: Doc, req: SyncRequest): { res: SyncResponse; changed: string[] } {
  const changed = merge(doc, req.changes)
  // El que pregunta conocía otra época de este almacén (o ninguna): le mandamos todo.
  const from = req.epoch === doc.epoch ? req.got : 0
  return { res: { changes: since(doc, from) }, changed }
}
