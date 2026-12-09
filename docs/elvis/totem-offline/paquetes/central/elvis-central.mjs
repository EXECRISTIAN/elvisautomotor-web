// docs/elvis/totem-offline/red/central.ts
import http from "node:http";
import dgram from "node:dgram";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// docs/elvis/totem-offline/red/core.ts
var newId = (p = "") => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
var emptyDoc = () => ({ epoch: newId("e"), seq: 0, items: {}, resetAt: 0 });
var newer = (a, b) => a.at > b.at || a.at === b.at && a.by > b.by;
function put(doc2, key, v, by, now = Date.now()) {
  const cur = doc2.items[key];
  if (cur && JSON.stringify(cur.v) === JSON.stringify(v)) return false;
  const at = Math.max(now, (cur?.at ?? 0) + 1);
  doc2.items[key] = { at, by, s: ++doc2.seq, v };
  return true;
}
function merge(doc2, ch) {
  const changed2 = [];
  if (ch.resetAt > doc2.resetAt) {
    doc2.resetAt = ch.resetAt;
    for (const [k, it] of Object.entries(doc2.items)) if (k.startsWith("v:") && it.at <= doc2.resetAt) {
      delete doc2.items[k];
      changed2.push(k);
    }
  }
  for (const [k, it] of Object.entries(ch.items)) {
    if (k.startsWith("v:") && it.at <= doc2.resetAt) continue;
    const cur = doc2.items[k];
    if (!cur || newer(it, cur)) {
      doc2.items[k] = { at: it.at, by: it.by, v: it.v, s: ++doc2.seq };
      changed2.push(k);
    }
  }
  return changed2;
}
function since(doc2, n) {
  const items = {};
  for (const [k, it] of Object.entries(doc2.items)) if (it.s > n) items[k] = { at: it.at, by: it.by, v: it.v };
  return { epoch: doc2.epoch, seq: doc2.seq, resetAt: doc2.resetAt, items };
}
async function exchange(doc2, link, me, ask) {
  const changed2 = [];
  let res = null;
  for (let round = 0; round < 2; round++) {
    const req = { from: me, epoch: link.epoch, got: link.got, changes: since(doc2, link.sent) };
    res = await ask(req);
    changed2.push(...merge(doc2, res.changes));
    const restarted = !!link.epoch && link.epoch !== res.changes.epoch;
    link.epoch = res.changes.epoch;
    link.got = res.changes.seq;
    if (restarted && link.sent > 0) {
      link.sent = 0;
      continue;
    }
    link.sent = req.changes.seq;
    break;
  }
  return { changed: changed2, res };
}
function answer(doc2, req) {
  const changed2 = merge(doc2, req.changes);
  const from = req.epoch === doc2.epoch ? req.got : 0;
  return { res: { changes: since(doc2, from) }, changed: changed2 };
}

// docs/elvis/totem-offline/red/nube.ts
var NUBE = "https://elvis-sync.execomar.workers.dev";
var Nube = class {
  constructor(sala, me, doc2, onChanged, onStatus, extra = {}) {
    this.sala = sala;
    this.me = me;
    this.doc = doc2;
    this.onChanged = onChanged;
    this.onStatus = onStatus;
    this.extra = extra;
    this.ws = null;
    this.wait = /* @__PURE__ */ new Map();
    this.n = 0;
    this.retry = 1e3;
    this.timer = null;
    this.stopped = false;
    this.ok = false;
    this.lastOk = 0;
    this.link = { epoch: "", sent: 0, got: 0 };
    this.busy = false;
    this.again = false;
    this.open();
  }
  url() {
    return (this.extra.url ?? NUBE).replace(/^http/, "ws") + "/sala/" + encodeURIComponent(this.sala) + "/ws?equipo=" + encodeURIComponent(this.me);
  }
  open() {
    if (this.stopped) return;
    const W = this.extra.WS ?? WebSocket;
    let ws;
    try {
      ws = new W(this.url());
    } catch {
      return this.later();
    }
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 1e3;
      this.ok = true;
      this.lastOk = Date.now();
      this.onStatus();
      void this.sync();
    };
    ws.onmessage = (e) => {
      let m;
      try {
        m = JSON.parse(String(e.data));
      } catch {
        return;
      }
      this.lastOk = Date.now();
      if (m.t === "sync") {
        this.wait.get(m.id)?.(m.res);
        this.wait.delete(m.id);
      } else if (m.t === "hay") void this.sync();
      else if (m.t === "error" && m.id !== void 0) {
        this.wait.get(m.id)?.(new Error(m.error));
        this.wait.delete(m.id);
      }
    };
    ws.onclose = ws.onerror = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.ok = false;
      this.onStatus();
      for (const f of this.wait.values()) f(new Error("cerrado"));
      this.wait.clear();
      this.later();
    };
  }
  later() {
    if (this.stopped || this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.open();
    }, this.retry);
    this.retry = Math.min(3e4, this.retry * 2);
  }
  /** Manda lo nuevo y trae lo nuevo. Si ya hay un intercambio en curso, se hace otro apenas termine. */
  async sync() {
    if (!this.ws || this.ws.readyState !== 1) return;
    if (this.busy) {
      this.again = true;
      return;
    }
    this.busy = true;
    try {
      const { changed: changed2 } = await exchange(this.doc(), this.link, this.me, (req) => new Promise((ok, bad) => {
        const id = ++this.n;
        const t = setTimeout(() => {
          this.wait.delete(id);
          bad(new Error("sin respuesta"));
        }, 15e3);
        this.wait.set(id, (r) => {
          clearTimeout(t);
          r instanceof Error ? bad(r) : ok(r);
        });
        this.ws.send(JSON.stringify({ t: "sync", id, req }));
      }));
      this.lastOk = Date.now();
      if (changed2.length) this.onChanged(changed2);
    } catch {
    }
    this.busy = false;
    if (this.again) {
      this.again = false;
      void this.sync();
    }
  }
  close() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    try {
      this.ws?.close();
    } catch {
    }
  }
};

// docs/elvis/totem-offline/red/central.ts
var PORT = Number(process.env.ELVIS_PUERTO || 8787);
var UDP = Number(process.env.ELVIS_UDP || 47878);
var DIR = process.env.ELVIS_DATOS || path.join(os.homedir(), ".elvis-central");
var HERE = path.dirname(fileURLToPath(import.meta.url));
var CLOUD = process.env.ELVIS_NUBE ?? NUBE;
fs.mkdirSync(DIR, { recursive: true });
var read = (f, d) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
  } catch {
    return d;
  }
};
var write = (f, v) => {
  const p = path.join(DIR, f);
  fs.writeFileSync(p + ".tmp", JSON.stringify(v));
  fs.renameSync(p + ".tmp", p);
};
var cfg = { id: newId("pc-"), name: os.hostname(), sala: "", links: {}, ...read("config.json", {}) };
var doc = read("datos.json", emptyDoc());
var dirty = false;
var saveCfg = () => write("config.json", cfg);
saveCfg();
setInterval(() => {
  if (dirty) {
    dirty = false;
    write("datos.json", doc);
  }
}, 1e3);
var log = (...a) => console.log((/* @__PURE__ */ new Date()).toLocaleTimeString(), ...a);
function myUrls() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const i of list ?? []) if (i.family === "IPv4" && !i.internal) out.push(`http://${i.address}:${PORT}`);
  return out.sort();
}
function announce() {
  if (!cfg.sala) return;
  if (put(doc, "dev:" + cfg.id, { name: cfg.name, kind: "central", urls: myUrls() }, cfg.id)) {
    dirty = true;
    changed();
  }
}
var peers = /* @__PURE__ */ new Map();
function learn(id, urls) {
  if (!id || id === cfg.id) return;
  const p = peers.get(id) ?? { id, urls: [], ok: 0, busy: false };
  p.urls = [.../* @__PURE__ */ new Set([...urls, ...p.urls])].slice(0, 8);
  peers.set(id, p);
}
function learnFromDoc() {
  for (const [k, it] of Object.entries(doc.items)) if (k.startsWith("dev:") && it.v?.kind === "central") learn(k.slice(4), it.v.urls ?? []);
}
async function post(url, body2, ms = 4e3) {
  const r = await fetch(url, { method: "POST", body: JSON.stringify(body2), headers: { "Content-Type": "application/json", "X-Elvis-Sala": cfg.sala }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
async function syncPeer(p) {
  if (p.busy || !cfg.sala) return;
  p.busy = true;
  const link = cfg.links[p.id] ??= { epoch: "", sent: 0, got: 0 };
  for (const url of [...new Set([p.url, ...p.urls].filter(Boolean))]) {
    try {
      const { changed: changed2 } = await exchange(doc, link, cfg.id, (req) => post(url + "/api/v2/sync", req));
      if (p.url !== url) log("Conectado con", p.id, "en", url);
      p.url = url;
      p.ok = Date.now();
      if (changed2.length) {
        dirty = true;
        changed2.length && changedLocal(changed2);
      }
      saveCfg();
      break;
    } catch {
    }
  }
  p.busy = false;
}
setInterval(() => {
  learnFromDoc();
  for (const p of peers.values()) void syncPeer(p);
}, 2e3);
var udp = dgram.createSocket({ type: "udp4", reuseAddr: true });
udp.on("message", (buf, rinfo) => {
  try {
    const m = JSON.parse(String(buf));
    if (m.app !== "elvis" || m.id === cfg.id) return;
    if (!cfg.sala && m.sala) {
      cfg.sala = m.sala;
      saveCfg();
      log("Se uni\xF3 a la sala", m.sala, "de", m.name);
      startCloud();
    }
    if (m.sala !== cfg.sala) return;
    learn(m.id, [`http://${rinfo.address}:${m.port}`]);
  } catch {
  }
});
udp.on("error", (e) => log("B\xFAsqueda en la red no disponible:", e.message));
udp.bind(UDP, () => {
  try {
    udp.setBroadcast(true);
  } catch {
  }
});
function broadcasts() {
  const out = /* @__PURE__ */ new Set(["255.255.255.255"]);
  for (const list of Object.values(os.networkInterfaces())) for (const i of list ?? []) {
    if (i.family !== "IPv4" || i.internal) continue;
    const ip = i.address.split(".").map(Number), mask = i.netmask.split(".").map(Number);
    out.add(ip.map((b, k) => b & mask[k] | ~mask[k] & 255).join("."));
  }
  return [...out];
}
setInterval(() => {
  announce();
  const msg = Buffer.from(JSON.stringify({ app: "elvis", id: cfg.id, name: cfg.name, sala: cfg.sala, port: PORT }));
  for (const b of broadcasts()) udp.send(msg, UDP, b, () => {
  });
}, 3e3);
var nube = null;
function startCloud() {
  if (nube || !cfg.sala || !CLOUD) return;
  const WS = globalThis.WebSocket;
  if (!WS) {
    log("Este Node no trae WebSocket (us\xE1 Node 22 o m\xE1s nuevo) : sin sincronizaci\xF3n por internet");
    return;
  }
  nube = new Nube(cfg.sala, cfg.id, () => doc, (keys) => {
    dirty = true;
    changedLocal(keys);
  }, () => log(nube?.ok ? "Conectado a internet" : "Sin internet: sigue en la red del local"), { url: CLOUD, WS });
  nube.link = cfg.links["nube"] ??= nube.link;
}
var waiting = /* @__PURE__ */ new Set();
function changed() {
  for (const f of waiting) f();
  waiting.clear();
  void nube?.sync();
  for (const p of peers.values()) void syncPeer(p);
}
function changedLocal(_keys) {
  for (const f of waiting) f();
  waiting.clear();
  void nube?.sync();
}
var pairs = /* @__PURE__ */ new Map();
var CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, X-Elvis-Sala", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Private-Network": "true", "Access-Control-Max-Age": "600" };
var json = (res, code, v) => {
  res.writeHead(code, { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(v));
};
var body = (req) => new Promise((ok, bad) => {
  let s = "";
  req.setEncoding("utf8");
  req.on("data", (c) => {
    s += c;
    if (s.length > 6e7) req.destroy();
  });
  req.on("end", () => ok(s));
  req.on("error", bad);
});
var TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };
http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://x");
  try {
    if (req.method === "OPTIONS") {
      res.writeHead(204, CORS);
      return res.end();
    }
    if (url.pathname === "/api/v2/hola") return json(res, 200, { app: "elvis", id: cfg.id, name: cfg.name, sala: cfg.sala, urls: myUrls() });
    if (url.pathname === "/api/v2/sync" && req.method === "POST") {
      const sala = String(req.headers["x-elvis-sala"] || "");
      if (!sala) return json(res, 400, { error: "Falta la sala" });
      if (!cfg.sala) {
        cfg.sala = sala;
        saveCfg();
        log("Se uni\xF3 a la sala", sala);
        startCloud();
      }
      if (sala !== cfg.sala) return json(res, 409, { error: "Este central es de otro local", sala: cfg.sala });
      const r = JSON.parse(await body(req));
      if (url.searchParams.get("esperar") && !Object.keys(r.changes.items).length && r.epoch === doc.epoch && r.got === doc.seq && r.changes.resetAt <= doc.resetAt) {
        await new Promise((ok) => {
          const t = setTimeout(ok, 2e4);
          waiting.add(() => {
            clearTimeout(t);
            ok();
          });
          req.on("close", () => {
            clearTimeout(t);
            ok();
          });
        });
      }
      const { res: out, changed: ch } = answer(doc, r);
      if (ch.length) {
        dirty = true;
        changed();
      }
      if (r.from?.startsWith("pc-")) learn(r.from, []);
      const known = [...peers.values()].filter((p) => p.url).map((p) => ({ id: p.id, name: "", urls: [p.url], at: p.ok }));
      return json(res, 200, { ...out, peers: [{ id: cfg.id, name: cfg.name, urls: myUrls(), at: Date.now() }, ...known] });
    }
    if (url.pathname.startsWith("/api/v2/par/")) {
      const dev = decodeURIComponent(url.pathname.slice(12));
      if (req.method === "POST") {
        const { sala, nombre, muestra, centrales } = JSON.parse(await body(req));
        if (!/^[A-Za-z0-9_-]{8,64}$/.test(String(sala))) return json(res, 400, { error: "C\xF3digo inv\xE1lido" });
        pairs.set(dev, { sala, nombre, muestra, centrales, at: Date.now() });
        return json(res, 200, { ok: true });
      }
      const p = pairs.get(dev);
      if (!p || Date.now() - p.at > 6e5) return json(res, 200, { sala: "" });
      pairs.delete(dev);
      return json(res, 200, { ...p, centrales: [.../* @__PURE__ */ new Set([...p.centrales ?? [], ...myUrls()])] });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { error: "No permitido" });
    let file = path.normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, "");
    if (!file || file.endsWith("/")) file += "index.html";
    const full = path.join(HERE, "publico", file);
    if (!full.startsWith(path.join(HERE, "publico")) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) return json(res, 404, { error: "No existe" });
    res.writeHead(200, { ...CORS, "Content-Type": TYPES[path.extname(full)] ?? "application/octet-stream", "Cache-Control": "no-cache" });
    fs.createReadStream(full).pipe(res);
  } catch (e) {
    json(res, 500, { error: String(e.message) });
  }
}).listen(PORT, () => {
  log(`Central "${cfg.name}" listo. Abr\xED el t\xF3tem en:`);
  log("  http://localhost:" + PORT);
  for (const u of myUrls()) log("  " + u);
  log(cfg.sala ? "Local (sala): " + cfg.sala : "Todav\xEDa sin local: se une solo al primero que se conecte o al escanear el QR.");
  startCloud();
  announce();
});
process.on("SIGINT", () => {
  if (dirty) write("datos.json", doc);
  process.exit(0);
});
process.on("SIGTERM", () => {
  if (dirty) write("datos.json", doc);
  process.exit(0);
});
