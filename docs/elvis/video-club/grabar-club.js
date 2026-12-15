// Video del Club de la Corona: graba cada escena como cuadros JPG (1920x1080, 25 fps).
// Todo corre en un solo navegador para que la cuenta del miembro y sus puntos sigan de una escena a otra.
const { chromium } = require('playwright')
const { Rec, newPage, card, target, WEB } = require('./base')

const CROWN = `<svg width="120" height="84" viewBox="0 0 60 42" fill="none" stroke="#e8c46a" stroke-width="2.4" stroke-linejoin="round"><path d="M5 36 L3 10 L17 22 L30 4 L43 22 L57 10 L55 36 Z"/><path d="M6 40 H54"/></svg>`
const SERIF = `font-family:'Cormorant Garamond','Playfair Display',Georgia,serif;font-weight:500`

;(async () => {
  const only = process.argv.slice(2), want = (id) => !only.length || only.includes(id)
  const b = await chromium.launch()

  if (want('01-portada')) await card(b, '01-portada', `<div class="fade">${CROWN}</div>
    <h1 class="fade" style="${SERIF};font-size:84px;margin-top:22px;line-height:1">El Club</h1>
    <h1 class="fade gold" style="${SERIF};font-style:italic;font-size:84px;margin-top:0;line-height:1.1">de la Corona</h1>
    <div class="line fade"></div><div class="sub fade">Elvis Automotores · la primera fila</div>`, 1.4)

  const page = await newPage(b)
  const go = async (u) => { await page.goto(WEB + u, { waitUntil: 'networkidle' }); await page.waitForTimeout(900) }

  // 02: el Club visto desde afuera (sin cuenta)
  await go('/rey/club')
  if (want('02-afuera')) {
    const r = new Rec(page, '02-afuera'); await r.init(); await r.cursor('flecha'); await r.place(900, 600, 0)
    await r.hold(2.4); await r.scrollTo(250, 1.8); await r.hold(2.0); await r.place(1000, 640, 1)
    await r.hover(page.getByText(/Quiero entrar/i).first(), 0.9)
    await r.holdUntil(target('02-afuera'))
  }
  // 03: crear la cuenta
  await page.getByText(/Quiero entrar/i).first().click(); await page.waitForLoadState('networkidle'); await page.waitForTimeout(900)
  await page.getByRole('button', { name: 'Crear cuenta' }).first().click(); await page.waitForTimeout(600)
  {
    const r = new Rec(page, '03-cuenta'); await r.init(); await r.cursor('flecha'); await r.place(640, 500, 1)
    const type = async (loc, text) => { await r.tap(loc, 0.45, 0.05); for (const ch of text) { await page.keyboard.type(ch); await r.frame() } await r.hold(0.15) }
    await r.hold(0.6)
    await type(page.locator('input[name=name]:visible'), 'Martín Gómez')
    await type(page.locator('input[name=email]:visible'), `martin.gomez${Date.now() % 100000}@gmail.com`)
    await type(page.locator('input[type=password]:visible').first(), 'corona2026')
    await r.tap(page.getByRole('button', { name: /^CREAR CUENTA$/i }).last(), 0.5, 0.1)
    await page.waitForURL(/unirme/, { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(800); await r.cursor('flecha')
    await r.holdUntil(target('03-cuenta', 0.6))
  }
  // 04: activar la membresía
  {
    const r = new Rec(page, '04-membresia'); await r.init(); await r.cursor('flecha'); await r.place(900, 650, 1)
    await r.hold(2.6)
    await r.tap(page.getByRole('button', { name: /ACTIVAR MEMBRES/i }), 0.8, 0.1)
    await page.waitForURL((u) => !/unirme/.test(u.toString()), { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(1200); await r.hide()
    await r.holdUntil(target('04-membresia', 0.8))
  }
  // 05: el Club por dentro
  {
    const r = new Rec(page, '05-adentro'); await r.init()
    await r.hold(2.2); await r.scrollToEl('Ganar', 1.4, 110); await r.hold(1.0); await r.scrollToEl('Antes que nadie', 1.2, 110); await r.hold(0.6); await r.scrollToEl('En la agencia', 1.2, 110)
    await r.holdUntil(target('05-adentro'))
  }
  // 06: jugar "Adivina qué auto es" y ganar 300 puntos
  await go('/rey/club/auto')
  {
    const r = new Rec(page, '06-juego'); await r.init(); await r.cursor('flecha'); await r.place(640, 450, 1)
    await r.hold(1.6)
    const pick = async (label, value) => { const sel = page.getByLabel(label); await r.moveTo(sel, 0.4); await r.ripple(); await sel.selectOption(value); await r.hold(0.35) }
    await pick(/MARCA/i, 'Fiat'); await pick(/MODELO/i, '600'); await pick(/AÑO/i, '2026'); await pick(/VERSIÓN/i, 'Hybrid 1.2')
    await r.tap(page.getByRole('button', { name: /RESPONDER/i }), 0.5, 0.2)
    await r.hide(); await page.waitForTimeout(300)
    await r.holdUntil(target('06-juego', 1.0))
  }
  // 07: los puntos y los canjes
  await go('/rey/club/puntos')
  {
    const r = new Rec(page, '07-puntos'); await r.init()
    await r.hold(2.0); await r.scrollToEl('Tu saldo', 1.4, 150); await r.holdUntil(target('07-puntos'))
  }
  // 08: rifa (elegir un número)
  await go('/rey/club/rifa')
  {
    const r = new Rec(page, '08-rifa'); await r.init(); await r.cursor('flecha'); await r.place(900, 500, 0)
    await r.hold(1.6); await r.scrollToEl('Elige tu número', 1.2, 130); await r.place(700, 520, 1)
    const libre = page.locator('button:not([disabled])', { hasText: /^\d\d$/ }).nth(12)
    await r.tap(libre, 0.7, 0.8); await r.hide()
    await r.holdUntil(target('08-rifa'))
  }
  // 09: subasta privada y preventa
  await go('/rey/club/subasta')
  {
    const r = new Rec(page, '09-subasta'); await r.init(); await r.cursor('flecha'); await r.place(800, 560, 0)
    await r.hold(1.2); await r.scrollToEl('Subasta en vivo', 1.0, 170); await r.place(800, 560, 1)
    await r.hover(page.getByRole('button', { name: /OFERTAR/i }), 0.7); await r.hold(0.6); await r.hide()
    await go('/rey/club/preventa'); await r.hold(0.5); await r.scrollTo(260, 1.2)
    await r.holdUntil(target('09-subasta'))
  }
  // 10: eventos y Pregúntale a Elvis
  await go('/rey/club/eventos')
  {
    const r = new Rec(page, '10-agencia'); await r.init()
    await r.hold(0.6); await r.scrollTo(260, 1.0); await r.hold(0.8)
    await go('/rey/club/preguntas'); await r.hold(0.4); await r.scrollTo(240, 1.0)
    await r.holdUntil(target('10-agencia', 1.2))
  }
  await page.context().close()

  if (want('11-cierre')) await card(b, '11-cierre', `<div class="fade">${CROWN}</div><h1 class="fade" style="margin-top:14px">Para lanzarlo</h1>
    <ul><li class="fade"><b>1</b> Definir los premios y su valor en puntos</li><li class="fade"><b>2</b> Conectar el cobro real con Mercado Pago</li><li class="fade"><b>3</b> Cargar los datos de ARCA para la facturación</li></ul>
    <div class="line fade"></div><h1 class="fade gold" style="${SERIF};font-style:italic;font-size:56px;margin-top:22px">¡El Club está listo para arrancar!</h1>`, 1.8)
  await b.close()
  console.log('listo')
})()
