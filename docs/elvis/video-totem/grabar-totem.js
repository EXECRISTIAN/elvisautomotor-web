// Graba las escenas del video del tótem (usa el tótem listo para usar).
const fs = require('fs'), path = require('path')
const { chromium } = require('playwright')
const { Rec, newPage, card, target, LOGO } = require('./base')
const TOTEM = 'file:///home/user/elvis-totem/LISTO-PARA-USAR/elvis-totem.html'
const yOf = (page, txt) => page.evaluate((t) => { const el = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent.trim() === t); return el ? el.getBoundingClientRect().top + scrollY : 0 }, txt)

async function innerScroll(r, txt, off, secs) {
  const info = await r.page.evaluate(([t, o]) => {
    const el = [...document.querySelectorAll('body *')].filter((e) => e.textContent.trim().startsWith(t)).pop()
    let sc = el.parentElement; while (sc && !(sc.scrollHeight > sc.clientHeight + 5 && /(auto|scroll)/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement
    sc = sc || document.scrollingElement; window.__sc = sc
    return { y0: sc.scrollTop, y1: sc.scrollTop + el.getBoundingClientRect().top - (sc === document.scrollingElement ? 0 : sc.getBoundingClientRect().top) - o }
  }, [txt, off])
  const k = Math.round(secs * 25)
  for (let i = 1; i <= k; i++) { const t = i / k, e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; await r.page.evaluate((v) => { window.__sc.scrollTop = v }, info.y0 + (info.y1 - info.y0) * e); await r.frame() }
}
async function totem(b) {
  const page = await newPage(b)
  await page.goto(TOTEM + '#totem'); await page.waitForTimeout(2000)
  const btn = (name) => page.getByRole('button', { name }).first()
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

  { const r = new Rec(page, '02-registro'); await r.init(); await r.cursor('dedo'); await r.place(900, 650, 0)
    await r.hold(1.2); await r.place(820, 640, 1)
    await r.tap(btn(/Tocá para comenzar/), 0.6, 0.7)
    await r.tap(btn(/Con mi DNI/), 0.6, 0.5)
    for (const d of '30123456') await r.tap(btn(new RegExp('^' + d + '$')), 0.12, 0)
    await r.tap(page.getByRole('button', { name: 'Continuar' }).last(), 0.4, 0.5)
    for (const ch of 'MARTIN') await r.tap(btn(new RegExp('^' + ch + '$')), 0.12, 0)
    await r.hold(0.3); await r.tap(page.getByRole('button', { name: 'Continuar' }).last(), 0.4, 0.2)
    await r.holdUntil(target('02-registro', 0.4)) }
  { const r = new Rec(page, '03-codigo'); await r.init(); await r.cursor('dedo')
    await r.hold(1.4); await r.tap(btn(/Comprar un 0 km/), 0.7, 0.0); await r.hide()
    await r.holdUntil(target('03-codigo', 1.2)) }
  { await page.goto(TOTEM + '#recepcion'); await page.waitForTimeout(1200)
    const r = new Rec(page, '04-recepcion'); await r.init(); await r.cursor('dedo'); await r.place(700, 450, 0)
    await r.hold(0.8); await r.place(700, 450, 1)
    await r.hover(page.getByText('Esperando').first(), 0.8); await r.hold(1.2)
    await r.hover(page.getByText(/Martin · Comprar/).first(), 0.6); await r.hold(1.6)
    await r.tap(page.getByRole('button', { name: 'Box 2', exact: true }), 0.6, 0.5)
    await r.tap(page.getByRole('button', { name: 'Escritorio de ventas', exact: true }), 0.6, 0.5)
    await r.tap(page.getByRole('button', { name: 'Box 1', exact: true }), 0.6, 0.6)
    const row = page.locator('li, div').filter({ hasText: /Martin/ }).filter({ has: page.getByRole('button', { name: 'Llamar', exact: true }) }).last()
    await r.tap(row.getByRole('button', { name: 'Llamar', exact: true }).first(), 0.7, 1.0)
    for (const n of ['Volver a llamar', 'Poner en espera', 'Terminar']) { await r.hover(page.getByRole('button', { name: n, exact: true }).first(), 0.5); await r.hold(0.7) }
    await r.hide(); await r.holdUntil(target('04-recepcion', 0.8)) }
  { await page.goto(TOTEM + '#pantalla'); await page.waitForTimeout(1500)
    const r = new Rec(page, '05-pantalla'); await r.init(); await r.hide(); await r.holdUntil(target('05-pantalla', 1.2)) }
  { await page.goto(TOTEM + '#configuraciones'); await page.waitForTimeout(1200)
    const r = new Rec(page, '06-configuraciones'); await r.init(); await r.cursor('dedo'); await r.place(900, 500, 0)
    await r.hold(1.2); await r.place(900, 480, 1)
    await r.tap(btn(/^Apariencia/), 0.7, 1.0)
    await r.tap(btn(/Aplicar la marca Elvis completa/), 0.7, 1.4)
    await page.goto(TOTEM + '#totem'); await page.waitForTimeout(600); await r.cursor('dedo'); await r.place(1400, 900, 0); await r.hold(2.6)
    await page.goto(TOTEM + '#configuraciones'); await page.waitForTimeout(500)
    const back = page.getByRole('button', { name: /Volver a Configuraciones/ })
    if (await back.isVisible().catch(() => false)) { await back.click(); await page.waitForTimeout(400) }
    await r.cursor('dedo'); await r.place(900, 600, 1); await r.hold(0.4)
    await r.tap(btn(/^Conexión/), 0.7, 0.0); await r.hide()
    await r.holdUntil(target('06-configuraciones', 0.8)) }
  { await page.goto(TOTEM + '#configuraciones'); await page.waitForTimeout(600)
    const back = page.getByRole('button', { name: /Volver a Configuraciones/ })
    if (await back.isVisible().catch(() => false)) { await back.click(); await page.waitForTimeout(400) }
    await page.evaluate(() => scrollTo(0, 0))
    const r = new Rec(page, '07-sonidos'); await r.init(); await r.cursor('dedo'); await r.place(900, 500, 0)
    const M = JSON.parse(fs.readFileSync(path.join(__dirname, 'snd/marcas.json'), 'utf8')), L = 0.35
    const probar = (t) => page.locator('.cfg-pick', { hasText: t }).getByLabel('Probar').first()
    await r.hold(0.6); await r.place(900, 480, 1)
    await r.tap(btn(/^Sonido\s*Activado/), 0.7, 0.6)
    await r.holdUntil(M.bocina + L - 0.78); await r.tap(probar('Doble bocina'), 0.5, 0); console.log('clic', 'Doble bocina', r.secs.toFixed(2)); await r.hold(0.6)
    await r.tap(page.getByRole('button', { name: 'Doble bocina', exact: true }), 0.5, 0.2); await r.hide()
    await innerScroll(r, 'Tonos', 120, 0.9); await r.cursor('dedo'); await r.place(700, 300, 1)
    await r.holdUntil(M.campanita + L - 0.78); await r.tap(probar('Campanita (dos tonos)'), 0.5, 0); console.log('clic', 'Campanita (dos tonos)', r.secs.toFixed(2)); await r.hold(0.8); await r.hide()
    await innerScroll(r, 'Divertidos', 160, 0.9); await r.cursor('dedo'); await r.place(700, 300, 1)
    await r.holdUntil(M.freezer + L - 0.78); await r.tap(probar('Freezer'), 0.5, 0); console.log('clic', 'Freezer', r.secs.toFixed(2)); await r.hold(2.6); await r.hide()
    await innerScroll(r, 'Subir un sonido propio', 300, 1.2)
    await r.hold(1.0); await innerScroll(r, 'Sonidos personalizados', 260, 1.0)
    await r.holdUntil(M.anuncio + L - 0.5)
    await page.goto(TOTEM + '#pantalla'); await page.waitForTimeout(400)
    // Ejemplo: un puesto de trabajo con nombre propio (los lugares se renombran desde Recepción).
    await page.evaluate(() => { const w = (n) => { for (const t of [...n.childNodes]) { if (t.nodeType === 3) t.textContent = t.textContent.replace('Box 1', 'Oficina del fondo, puerta derecha'); else w(t) } }; w(document.body) })
    await r.holdUntil(target('07-sonidos', 0.6)) }
  await page.context().close()
}

;(async () => {
  const b = await chromium.launch()
  await totem(b)
  const chip = (t) => `<span class="fade" style="display:inline-block;padding:14px 26px;margin:8px;border-radius:14px;background:#17191e;border:1px solid #333;font-size:28px;font-weight:600">${t}</span>`
  await card(b, '08-sistemas', `<h1 class="fade" style="margin-top:0">Preparado para</h1><div style="margin-top:30px;text-align:center;max-width:1000px">${['Windows', 'Linux', 'Android', 'Android TV'].map(chip).join('')}</div>
    <div class="line fade"></div><div class="sub fade" style="font-size:28px">Opcional: <span class="gold">en línea, versión web</span></div>`, 0.5)
  await card(b, '09-cierre', `<div class="logo fade" style="transform:scale(.4);margin:-60px 0 -30px">${LOGO}</div><h1 class="fade" style="font-size:40px">Una breve introducción a todo lo que trae el tótem</h1>
    <ul><li class="fade"><b>✓</b> Fácil de usar</li><li class="fade"><b>✓</b> Fácil de entender</li><li class="fade"><b>✓</b> En un formato familiar</li></ul>
    <div class="line fade"></div><h1 class="fade gold" style="font-size:52px;margin-top:22px">¡Gracias, Elvis!</h1>`, 1.0)
  await b.close()
})()
