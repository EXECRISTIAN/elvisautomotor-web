// Graba cada escena del video como cuadros JPG (1920x1080, 25 fps) con Playwright + CDP.
// Uso: node grabar.js [id-escena ...]
const { chromium, devices } = require('playwright')
const fs = require('fs')
const path = require('path')

const FPS = 25
const DIR = __dirname
const WEB = 'http://localhost:3000'
const TOTEM = 'file:///home/user/elvis-totem/LISTO-PARA-USAR/elvis-totem.html'
const DUR = JSON.parse(fs.readFileSync(path.join(DIR, 'duraciones.json'), 'utf8'))
const LOGO = fs.readFileSync('/home/user/elvisautomotor-web/docs/elvis/logo/elvis-logo-completo.svg', 'utf8')
const target = (id, extra = 1.0) => DUR[id] + extra

// Reloj fijo en 11:05 de la mañana (hora de Argentina) para que la pantalla de turnos muestre una hora de atención.
const CLOCK = `(() => { const want = new Date('2026-12-15T11:05:00-03:00').getTime(); const off = want - Date.now(); const D = Date;
  class F extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off) } static now() { return D.now() + off } }
  globalThis.Date = F })()`

class Rec {
  constructor(page, id) {
    this.page = page; this.id = id; this.n = 0; this.cur = null
    this.dir = path.join(DIR, 'frames', id); fs.rmSync(this.dir, { recursive: true, force: true }); fs.mkdirSync(this.dir, { recursive: true })
  }
  async init() { this.cdp = await this.page.context().newCDPSession(this.page) }
  async frame() {
    const t0 = Date.now()
    const { data } = await this.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 })
    fs.writeFileSync(path.join(this.dir, `f${String(this.n++).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'))
    const left = 1000 / FPS - (Date.now() - t0); if (left > 0) await new Promise((r) => setTimeout(r, left))
  }
  get secs() { return this.n / FPS }
  async hold(s) { for (let i = 0, k = Math.round(s * FPS); i < k; i++) await this.frame() }
  async holdUntil(s) { while (this.secs < s) await this.frame() }
  async scrollTo(y, s) {
    const y0 = await this.page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; return scrollY })
    const k = Math.max(1, Math.round(s * FPS))
    for (let i = 1; i <= k; i++) { const t = i / k, e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; await this.page.evaluate((v) => scrollTo(0, v), y0 + (y - y0) * e); await this.frame() }
  }
  async scrollToEl(sel, s, offset = 90) {
    const y = await this.page.evaluate(([q, o]) => { const el = document.querySelector(q) || [...document.querySelectorAll('h1,h2,h3')].find((h) => h.innerText.trim().toUpperCase().startsWith(q.toUpperCase())); return el ? el.getBoundingClientRect().top + scrollY - o : scrollY }, [sel, offset])
    await this.scrollTo(y, s)
  }
  // Cursor visible: flecha para la web, dedo (círculo) para el tótem.
  async cursor(kind) {
    this.kind = kind
    await this.page.evaluate((kind) => {
      let c = document.getElementById('__cur'); if (c) c.remove()
      c = document.createElement('div'); c.id = '__cur'
      c.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transition:none;opacity:0'
      c.innerHTML = kind === 'dedo'
        ? '<div style="width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;background:rgba(255,255,255,.35);border:3px solid rgba(255,255,255,.9);box-shadow:0 2px 12px rgba(0,0,0,.5)"></div><div id="__rip" style="position:absolute;left:0;top:0;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;border:3px solid #ffe14d;opacity:0"></div>'
        : '<svg width="30" height="30" viewBox="0 0 24 24" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))"><path d="M4 2l16 9.5-7 1.6 4.3 7.6-2.9 1.6-4.3-7.6L4 20z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg><div id="__rip" style="position:absolute;left:0;top:0;width:50px;height:50px;margin:-25px 0 0 -25px;border-radius:50%;border:3px solid #ffe14d;opacity:0"></div>'
      document.body.appendChild(c)
    }, kind)
    if (this.cur) await this.place(this.cur.x, this.cur.y, 1)
  }
  async hide() { await this.page.evaluate(() => { const c = document.getElementById('__cur'); if (c) c.remove() }); this.cur = null }
  async place(x, y, op = 1) { this.cur = { x, y }; await this.page.evaluate(([x, y, op]) => { const c = document.getElementById('__cur'); if (c) { c.style.transform = `translate(${x}px,${y}px)`; c.style.opacity = op } }, [x, y, op]) }
  async moveTo(loc, s = 0.6) {
    await loc.scrollIntoViewIfNeeded().catch(() => {})
    const b = await loc.boundingBox(); if (!b) throw new Error('sin caja: ' + loc)
    const x = b.x + b.width / 2, y = b.y + b.height / 2
    const from = this.cur || { x: x + 260, y: y + 220 }
    const k = Math.max(1, Math.round(s * FPS))
    for (let i = 1; i <= k; i++) { const t = i / k, e = 1 - Math.pow(1 - t, 3); await this.place(from.x + (x - from.x) * e, from.y + (y - from.y) * e); await this.frame() }
  }
  async ripple() {
    for (let i = 1; i <= 6; i++) { await this.page.evaluate((i) => { const r = document.getElementById('__rip'); if (r) { r.style.opacity = String(1 - i / 6); r.style.transform = `scale(${1 + i * 0.25})` } }, i); await this.frame() }
    await this.page.evaluate(() => { const r = document.getElementById('__rip'); if (r) r.style.opacity = 0 })
  }
  async tap(loc, s = 0.5, after = 0.4) { await this.moveTo(loc, s); await this.ripple(); await loc.click({ force: true }); await this.cursor(this.kind); await this.hold(after) }
  async hover(loc, s = 0.7) { await this.moveTo(loc, s); await loc.hover({ force: true }).catch(() => {}) }
}

async function newPage(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires', ...opts })
  await ctx.addInitScript(CLOCK)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('  [error de página]', e.message.slice(0, 120)))
  return page
}

async function card(browser, id, html, extra) {
  const page = await newPage(browser)
  await page.setContent(`<!doctype html><html><head><style>
    @font-face{font-family:I;src:local('Inter')}
    *{margin:0;box-sizing:border-box} body{width:1280px;height:720px;background:radial-gradient(ellipse at 50% 40%,#1b1d22 0%,#060607 70%);color:#fff;font-family:Inter,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}
    .fade{opacity:0} .logo svg{width:520px;height:auto} h1{font-size:46px;font-weight:700;letter-spacing:-.5px;margin-top:34px;text-align:center}
    .sub{font-size:24px;color:#cfcfcf;margin-top:14px;text-align:center} .gold{color:#e8c46a} .line{width:120px;height:3px;background:linear-gradient(90deg,#e8c46a,#ffe14d);margin:30px auto 0;border-radius:2px}
    ul{list-style:none;margin-top:28px;font-size:25px;color:#e9e9e9} li{margin:14px 0;display:flex;align-items:center;gap:16px} li b{display:inline-flex;width:34px;height:34px;border-radius:50%;background:#ffe14d;color:#111;align-items:center;justify-content:center;font-size:18px}
  </style></head><body>${html}</body></html>`)
  await page.waitForTimeout(300)
  const r = new Rec(page, id); await r.init()
  const items = await page.$$('.fade')
  for (const el of items) { for (let i = 1; i <= 10; i++) { await el.evaluate((e, o) => { e.style.opacity = o; e.style.transform = `translateY(${(1 - o) * 14}px)` }, i / 10); await r.frame() } await r.hold(0.15) }
  await r.holdUntil(target(id, extra))
  await page.context().close()
}


module.exports = { Rec, newPage, card, target, WEB, LOGO, FPS }
