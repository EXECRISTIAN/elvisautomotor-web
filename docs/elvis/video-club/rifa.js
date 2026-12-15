const { chromium } = require('playwright')
const path = require('path')
const { Rec, newPage, card, target, WEB } = require('./base')
const FIX = () => {
  const walk = (n) => { for (const t of [...n.childNodes]) { if (t.nodeType === 3) t.textContent = t.textContent.replace('Premio mayor: un fin de semana con un 0 km a elección.', 'Premios a elección para el 1.º, 2.º y 3.º lugar.'); else walk(t) } }
  walk(document.body)
  for (const h of document.querySelectorAll('h2,h3')) if (h.textContent.trim() === 'Premio mayor') {
    h.textContent = 'Premios'; const box = h.parentElement
    const p = box.querySelector('p'); if (p) p.textContent = 'A elección, para los tres primeros lugares.'
    const li = [...box.querySelectorAll('li')].find((l) => l.textContent.includes('2.º premio'))
    if (li) li.outerHTML = '<li><b>1.º lugar</b> premio a elección</li><li><b>2.º lugar</b> premio a elección</li><li><b>3.º lugar</b> premio a elección</li>'
  }
}
;(async () => {
  const b = await chromium.launch()
  await card(b, '00-aviso', `<div class="fade" style="font-size:30px;font-weight:800;letter-spacing:6px;color:#111;background:#ffe14d;padding:10px 28px;border-radius:10px">¡AVISO!</div>
    <h1 class="fade" style="font-size:52px;margin-top:34px">Ponga pantalla completa</h1><h1 class="fade" style="font-size:52px;margin-top:10px">y suba el volumen 🔊</h1>`, 0.2)
  const page = await newPage(b)
  // cuenta de miembro nueva (igual que en el video)
  await page.goto(WEB + '/account?next=/rey/club/entrar', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Crear cuenta' }).first().click()
  await page.locator('input[name=name]:visible').fill('Martín Gómez'); await page.locator('input[name=email]:visible').fill(`martin${Date.now()}@gmail.com`); await page.locator('input[type=password]:visible').first().fill('corona2026')
  await page.getByRole('button', { name: /^CREAR CUENTA$/i }).last().click(); await page.waitForURL(/unirme/, { timeout: 15000 })
  await page.getByRole('button', { name: /ACTIVAR MEMBRES/i }).click(); await page.waitForTimeout(2500)
  await page.goto(WEB + '/rey/club/rifa', { waitUntil: 'networkidle' }); await page.waitForTimeout(900); await page.evaluate(FIX)
  const r = new Rec(page, '08-rifa'); await r.init(); await r.cursor('flecha'); await r.place(900, 500, 0)
  await r.hold(2.2); await r.scrollToEl('Elige tu número', 1.2, 130); await r.place(700, 520, 1)
  await r.tap(page.locator('button:not([disabled])', { hasText: /^\d\d$/ }).nth(12), 0.7, 0.2); await page.evaluate(FIX); await r.hold(0.6); await r.hide()
  await r.holdUntil(target('08-rifa'))
  await b.close()
})()
