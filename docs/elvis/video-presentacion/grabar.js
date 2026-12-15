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

const SCENES = {
  async '01-portada'(b) {
    await card(b, '01-portada', `<div class="logo fade">${LOGO}</div><div class="line fade"></div><h1 class="fade">Tu web y tu tótem de bienvenida</h1><div class="sub fade">Presentación para Elvis · Diciembre 2026</div>`, 1.4)
  },
  async '02-inicio'(b) {
    const page = await newPage(b); await page.goto(WEB + '/', { waitUntil: 'networkidle' }); await page.waitForTimeout(800)
    const r = new Rec(page, '02-inicio'); await r.init(); await r.cursor('flecha'); await r.place(900, 520, 0)
    await r.hold(2.2)
    await r.scrollToEl('MARCAS QUE', 1.6, 70); await r.hold(1.6)
    await r.scrollTo(99999, 1.4); await r.hold(0.6)
    await r.place(1000, 420, 1); await r.hover(page.getByRole('link', { name: /CONSULTA POR WHATSAPP/i }).first(), 0.9)
    await r.holdUntil(target('02-inicio')); await page.context().close()
  },
  async '03-nosotros'(b) {
    const page = await newPage(b); await page.goto(WEB + '/nosotros', { waitUntil: 'networkidle' }); await page.waitForTimeout(800)
    const r = new Rec(page, '03-nosotros'); await r.init()
    await r.hold(2.6)
    await r.scrollToEl('RESPALDO', 1.5, 160); await r.hold(1.5)
    await r.scrollToEl('LO QUE SE RESUELVE', 1.5, 330); await r.holdUntil(target('03-nosotros')); await page.context().close()
  },
  async '04-como-llegar'(b) {
    const page = await newPage(b); await page.goto(WEB + '/contact', { waitUntil: 'networkidle' }); await page.waitForTimeout(800)
    const r = new Rec(page, '04-como-llegar'); await r.init(); await r.cursor('flecha'); await r.place(700, 600, 1)
    await r.hold(1.0)
    await r.hover(page.getByRole('link', { name: /ABRIR EN EL MAPA/i }).first(), 0.8); await r.hold(1.0)
    await r.hover(page.getByText('Horarios', { exact: true }).first(), 0.8)
    await r.holdUntil(target('04-como-llegar')); await page.context().close()
  },
  async '05-club'(b) {
    const page = await newPage(b); await page.goto(WEB + '/rey/club', { waitUntil: 'networkidle' }); await page.waitForTimeout(1000)
    const r = new Rec(page, '05-club'); await r.init()
    await r.hold(2.4)
    await r.scrollTo(260, 1.8); await r.hold(2.2)
    await r.scrollTo(520, 1.6); await r.holdUntil(target('05-club')); await page.context().close()
  },
  async '06-celular'(b) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, locale: 'es-AR' })
    const page = await ctx.newPage(); await page.goto(WEB + '/', { waitUntil: 'networkidle' }); await page.waitForTimeout(1000)
    const r = new Rec(page, '06-celular'); await r.init()
    await r.hold(1.3); await r.scrollTo(700, 1.6); await r.hold(0.6); await r.scrollTo(1500, 1.4)
    await r.holdUntil(target('06-celular', 1.4)); await ctx.close()
  },
  async '07-panel'(b) {
    const page = await newPage(b, { storageState: path.join(DIR, 'sesion-panel.json') })
    await page.goto(WEB + '/dashboard', { waitUntil: 'networkidle' }); await page.waitForTimeout(1200)
    const r = new Rec(page, '07-panel'); await r.init(); await r.cursor('flecha'); await r.place(640, 420, 1)
    await r.hold(0.8); await r.hover(page.getByText('Vehículos', { exact: true }).first(), 0.6); await r.hold(0.3); await r.hover(page.getByText('Consultas', { exact: true }).first(), 0.5); await r.hold(0.4)
    await r.tap(page.getByRole('link', { name: 'Configuración', exact: true }).first(), 0.7, 0.1)
    await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(700); await r.cursor('flecha'); await r.hold(2.0)
    await r.tap(page.locator('button[data-sidebar="menu-button"]', { hasText: 'Ventas' }).first(), 0.6, 0.3)
    await r.tap(page.getByRole('link', { name: 'Tótem', exact: true }).first(), 0.5, 0.1)
    await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(700); await r.cursor('flecha')
    await r.tap(page.getByText('Opciones del tótem', { exact: true }).first(), 0.6, 0.2)
    await page.waitForTimeout(400)
    await r.holdUntil(target('07-panel')); await page.context().close()
  },
  async '08-titulo-totem'(b) {
    await card(b, '08-titulo-totem', `<div class="logo fade" style="transform:scale(.6)">${LOGO}</div><h1 class="fade" style="font-size:60px">El tótem de bienvenida</h1><div class="sub fade">Una pantalla táctil en la entrada del salón</div><div class="line fade"></div>`, 1.2)
  },
  // Las escenas 09 a 13 comparten el mismo tótem (mismos turnos): ver totem().
}

async function totem(b, only) {
  const want = (id) => !only.length || only.includes(id)
  const page = await newPage(b)
  await page.goto(TOTEM + '#totem'); await page.waitForTimeout(2000)
  const btn = (name) => page.getByRole('button', { name }).first()
  // Dos visitas previas (fuera de cámara): Carolina por celular y Lucas por nombre; a Carolina ya la llamaron.
  const quick = async (how, digits, letters, motivo) => {
    await btn(/Tocá para comenzar/).click(); await page.waitForTimeout(400); await btn(how).click(); await page.waitForTimeout(400)
    for (const d of digits) { await btn(new RegExp('^' + d + '$')).click(); await page.waitForTimeout(60) }
    if (digits) { await page.getByRole('button', { name: 'Continuar' }).last().click(); await page.waitForTimeout(500) }
    for (const ch of letters) { await btn(new RegExp('^' + ch + '$')).click(); await page.waitForTimeout(60) }
    if (letters) { await page.getByRole('button', { name: 'Continuar' }).last().click(); await page.waitForTimeout(500) }
    await btn(motivo).click(); await page.waitForTimeout(800)
    await page.goto(TOTEM + '#totem'); await page.reload(); await page.waitForTimeout(1200)
  }
  await quick(/Con mi celular/, '1155551234', 'CAROLINA', /Financiación/)
  await quick(/Con mi nombre/, '', 'LUCAS', /Vender mi auto/)
  await page.goto(TOTEM + '#recepcion'); await page.waitForTimeout(1000)
  await page.getByRole('button', { name: 'Box 2', exact: true }).click(); await page.waitForTimeout(300)
  await page.getByRole('button', { name: 'Llamar', exact: true }).first().click(); await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Box 1', exact: true }).click(); await page.waitForTimeout(300)
  await page.goto(TOTEM + '#totem'); await page.reload(); await page.waitForTimeout(2000)

  if (want('09-registro')) {
    const r = new Rec(page, '09-registro'); await r.init(); await r.cursor('dedo'); await r.place(900, 650, 0)
    await r.hold(1.2); await r.place(820, 640, 1)
    await r.tap(btn(/Tocá para comenzar/), 0.6, 0.7)
    await r.tap(btn(/Con mi DNI/), 0.6, 0.5)
    for (const d of '30123456') await r.tap(btn(new RegExp('^' + d + '$')), 0.12, 0)
    await r.tap(page.getByRole('button', { name: 'Continuar' }).last(), 0.4, 0.5)
    for (const ch of 'MARTIN') await r.tap(btn(new RegExp('^' + ch + '$')), 0.12, 0)
    await r.hold(0.3); await r.tap(page.getByRole('button', { name: 'Continuar' }).last(), 0.4, 0.2)
    await r.holdUntil(target('09-registro', 0.4))
  }
  if (want('10-codigo')) {
    const r = new Rec(page, '10-codigo'); await r.init(); await r.cursor('dedo')
    await r.hold(1.4)
    await r.tap(btn(/Comprar un 0 km/), 0.7, 0.0); await r.hide()
    await r.holdUntil(target('10-codigo', 1.2))
  }
  if (want('11-recepcion')) {
    await page.goto(TOTEM + '#recepcion'); await page.waitForTimeout(1200)
    const r = new Rec(page, '11-recepcion'); await r.init(); await r.cursor('dedo'); await r.place(900, 600, 0)
    await r.hold(1.5); await r.place(1000, 560, 1)
    const row = page.locator('li, div').filter({ hasText: /Martin/ }).filter({ has: page.getByRole('button', { name: 'Llamar', exact: true }) }).last()
    await r.tap(row.getByRole('button', { name: 'Llamar', exact: true }).first(), 0.8, 0.0); await r.hide()
    await r.holdUntil(target('11-recepcion'))
  }
  if (want('12-pantalla')) {
    await page.goto(TOTEM + '#pantalla'); await page.waitForTimeout(1500)
    const r = new Rec(page, '12-pantalla'); await r.init(); await r.hide()
    await r.holdUntil(target('12-pantalla', 1.2))
  }
  if (want('13-configuraciones')) {
    await page.goto(TOTEM + '#configuraciones'); await page.waitForTimeout(1200)
    const r = new Rec(page, '13-configuraciones'); await r.init(); await r.cursor('dedo'); await r.place(900, 500, 0)
    await r.hold(1.2); await r.place(900, 480, 1)
    await r.tap(btn(/^Apariencia/), 0.7, 1.0)
    await r.tap(btn(/Aplicar la marca Elvis completa/), 0.7, 1.4)
    await page.goto(TOTEM + '#totem'); await page.waitForTimeout(600); await r.cursor('dedo'); await r.place(1400, 900, 0); await r.hold(2.6)
    await page.goto(TOTEM + '#configuraciones'); await page.waitForTimeout(500)
    const back = page.getByRole('button', { name: /Volver a Configuraciones/ })
    if (await back.isVisible().catch(() => false)) { await back.click(); await page.waitForTimeout(400) }
    await r.cursor('dedo'); await r.place(900, 600, 1); await r.hold(0.4)
    await r.tap(btn(/^Conexión/), 0.7, 0.0); await r.hide()
    await r.holdUntil(target('13-configuraciones', 0.8))
  }
  await page.context().close()
}

SCENES['14-cierre'] = async (b) => {
  await card(b, '14-cierre', `<h1 class="fade" style="margin-top:0">Lo que falta de tu lado</h1>
    <ul><li class="fade"><b>1</b> Actualizar la dirección en Google Maps</li><li class="fade"><b>2</b> Pasarnos las reseñas reales de Google</li><li class="fade"><b>3</b> Definir los premios del Club</li></ul>
    <div class="line fade"></div><h1 class="fade gold" style="font-size:52px;margin-top:26px">¡Gracias, Elvis!</h1>`, 1.8)
}

;(async () => {
  const only = process.argv.slice(2)
  const b = await chromium.launch()
  for (const [id, fn] of Object.entries(SCENES)) {
    if (only.length && !only.includes(id)) continue
    const t = Date.now(); await fn(b); console.log(id, 'ok', ((Date.now() - t) / 1000).toFixed(1) + ' s', fs.readdirSync(path.join(DIR, 'frames', id)).length, 'cuadros')
    if (id === '08-titulo-totem' || (only.length && only.every((x) => !SCENES[x]))) {}
  }
  const tot = ['09-registro', '10-codigo', '11-recepcion', '12-pantalla', '13-configuraciones']
  if (!only.length || only.some((x) => tot.includes(x))) { await totem(b, only.filter((x) => tot.includes(x))); for (const id of tot) if (fs.existsSync(path.join(DIR, 'frames', id))) console.log(id, fs.readdirSync(path.join(DIR, 'frames', id)).length, 'cuadros') }
  await b.close()
})()
