// docs/elvis/totem-offline/red/core.ts
var newId = (p = "") => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
var emptyDoc = () => ({ epoch: newId("e"), seq: 0, items: {}, resetAt: 0 });
var newer = (a, b) => a.at > b.at || a.at === b.at && a.by > b.by;
function merge(doc, ch) {
  const changed = [];
  if (ch.resetAt > doc.resetAt) {
    doc.resetAt = ch.resetAt;
    for (const [k, it] of Object.entries(doc.items)) if (k.startsWith("v:") && it.at <= doc.resetAt) {
      delete doc.items[k];
      changed.push(k);
    }
  }
  for (const [k, it] of Object.entries(ch.items)) {
    if (k.startsWith("v:") && it.at <= doc.resetAt) continue;
    const cur = doc.items[k];
    if (!cur || newer(it, cur)) {
      doc.items[k] = { at: it.at, by: it.by, v: it.v, s: ++doc.seq };
      changed.push(k);
    }
  }
  return changed;
}
function since(doc, n) {
  const items = {};
  for (const [k, it] of Object.entries(doc.items)) if (it.s > n) items[k] = { at: it.at, by: it.by, v: it.v };
  return { epoch: doc.epoch, seq: doc.seq, resetAt: doc.resetAt, items };
}
function answer(doc, req) {
  const changed = merge(doc, req.changes);
  const from = req.epoch === doc.epoch ? req.got : 0;
  return { res: { changes: since(doc, from) }, changed };
}

// docs/elvis/totem-offline/red/nube-worker.ts
var CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Max-Age": "600" };
var json = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
var VALID = /^[A-Za-z0-9_-]{8,64}$/;
var nube_worker_default = {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const [, kind, id, rest] = url.pathname.split("/");
    if (url.pathname === "/" || url.pathname === "/hola") return json({ app: "elvis-sync", ok: true });
    if (!id || !VALID.test(id)) return json({ error: "C\xF3digo inv\xE1lido" }, 400);
    if (kind === "sala") return env.SALA.get(env.SALA.idFromName(id)).fetch(req);
    if (kind === "par") return env.PAR.get(env.PAR.idFromName(id)).fetch(req);
    return json({ error: "No existe" }, 404);
  }
};
var Sala = class {
  constructor(state) {
    this.state = state;
    this.doc = null;
  }
  async load() {
    if (this.doc) return this.doc;
    const meta = await this.state.storage.get("meta");
    const doc = emptyDoc();
    if (meta) Object.assign(doc, meta);
    const items = await this.state.storage.list({ prefix: "i:" });
    for (const [k, v] of items) doc.items[k.slice(2)] = v;
    if (!meta) await this.state.storage.put("meta", { epoch: doc.epoch, seq: doc.seq, resetAt: doc.resetAt });
    return this.doc = doc;
  }
  async handle(r) {
    const doc = await this.load();
    const before = new Set(Object.keys(doc.items));
    const { res, changed } = answer(doc, r);
    if (changed.length || r.changes.resetAt) {
      const put = {};
      for (const k of changed) if (doc.items[k]) put["i:" + k] = doc.items[k];
      const gone = changed.filter((k) => !doc.items[k] && before.has(k)).map((k) => "i:" + k);
      const entries = Object.entries(put);
      for (let i = 0; i < entries.length; i += 128) await this.state.storage.put(Object.fromEntries(entries.slice(i, i + 128)));
      for (let i = 0; i < gone.length; i += 128) await this.state.storage.delete(gone.slice(i, i + 128));
      await this.state.storage.put("meta", { epoch: doc.epoch, seq: doc.seq, resetAt: doc.resetAt });
    }
    return { res, changed };
  }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname.endsWith("/ws")) {
      if (req.headers.get("Upgrade") !== "websocket") return json({ error: "Se espera WebSocket" }, 426);
      const pair = new WebSocketPair();
      this.state.acceptWebSocket(pair[1]);
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    if (url.pathname.endsWith("/sync") && req.method === "POST") {
      const { res, changed } = await this.handle(await req.json());
      if (changed.length) this.tell(null);
      return json(res);
    }
    if (url.pathname.endsWith("/equipos")) return json({ conectados: this.state.getWebSockets().length });
    return json({ error: "No existe" }, 404);
  }
  /** Avisa a todos los conectados (menos al que hizo el cambio) que hay algo nuevo. */
  tell(except) {
    for (const ws of this.state.getWebSockets()) if (ws !== except) {
      try {
        ws.send('{"t":"hay"}');
      } catch {
      }
    }
  }
  async webSocketMessage(ws, msg) {
    let m;
    try {
      m = JSON.parse(typeof msg === "string" ? msg : new TextDecoder().decode(msg));
    } catch {
      return;
    }
    if (m.t !== "sync") return;
    try {
      const { res, changed } = await this.handle(m.req);
      ws.send(JSON.stringify({ t: "sync", id: m.id, res }));
      if (changed.length) this.tell(ws);
    } catch (e) {
      ws.send(JSON.stringify({ t: "error", id: m.id, error: String(e.message) }));
    }
  }
  async webSocketClose(ws) {
    try {
      ws.close();
    } catch {
    }
  }
};
var Par = class {
  constructor(state) {
    this.state = state;
  }
  async fetch(req) {
    if (req.method === "POST") {
      const { sala, nombre, muestra, centrales } = await req.json();
      if (!VALID.test(sala)) return json({ error: "C\xF3digo inv\xE1lido" }, 400);
      await this.state.storage.put("par", { sala, nombre, muestra, centrales: (centrales ?? []).slice(0, 8), at: Date.now() });
      return json({ ok: true });
    }
    const p = await this.state.storage.get("par");
    if (!p || Date.now() - p.at > 6e5) return json({ sala: "" });
    await this.state.storage.delete("par");
    return json(p);
  }
};
export {
  Par,
  Sala,
  nube_worker_default as default
};
