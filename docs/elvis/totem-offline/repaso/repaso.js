// Repaso visual: cada tema × cada pantalla. Capturas + medición de contraste por píxeles.
const { chromium } = require('playwright')
const fs = require('fs')
const OUT = __dirname + '/v2'; fs.mkdirSync(OUT + '/bg', { recursive: true })
const URL = 'file:///home/user/elvisautomotor-web/docs/elvis/totem-offline/totem-offline.html'
const THEMES = ['elvis', 'chapa', 'fuego', 'grafito', 'azul', 'verde', 'dorado', 'blanco', 'claro', 'contraste']
const ONLY = process.argv[2] ? process.argv[2].split(',') : THEMES
const now = Date.now()
const iso = (m) => new Date(now - m * 60000).toISOString()
const VISITS = [
  { id: 'a', code: 'K004', name: 'Martina', reason: 'buy-new', vehicle: '', status: 'attending', createdAt: iso(14), calledAt: iso(1), location: 'Box 1' },
  { id: 'b', code: 'K005', name: 'Jorge', reason: 'financing', vehicle: 'Fiat Cronos 2021', status: 'waiting', createdAt: iso(9), calledAt: null, location: '' },
  { id: 'c', code: 'K006', name: '', reason: 'other', vehicle: '', status: 'waiting', createdAt: iso(5), calledAt: null, location: '' },
  { id: 'd', code: 'K007', name: 'Lucía', reason: 'pickup', vehicle: '', status: 'waiting', createdAt: iso(2), calledAt: null, location: '' },
  { id: 'e', code: 'K002', name: 'Pedro', reason: 'buy-used', vehicle: '', status: 'done', createdAt: iso(40), calledAt: iso(30), location: 'Box 2' },
  { id: 'f', code: 'K003', name: 'Ana', reason: 'paperwork', vehicle: '', status: 'attending', createdAt: iso(25), calledAt: iso(12), location: 'Box 2' },
  { id: 'g', code: 'K001', name: 'Raúl', reason: 'other', vehicle: '', status: 'left', createdAt: iso(50), calledAt: null, location: '' },
]

// Corre dentro de la página: junta textos, íconos y bordes de botones con sus rectángulos y colores.
function collect() {
  const vis = (el) => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return null
    let op = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') return null; op *= +cs.opacity } return op < 0.05 ? null : { r, op } }
  const desc = (el) => { const p = []; for (let e = el; e && p.length < 3 && e !== document.body; e = e.parentElement) p.unshift(e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '')); return p.join(' > ') }
  const items = []
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue
    const tag = el.tagName.toLowerCase()
    if (tag === 'svg') {
      const v = vis(el); if (!v || v.r.width > 200) continue
      if (el.closest('.totem-logo,.tvb-logo,.totem-bar-logo,.cfg-logo,[class*=logo]')) continue
      const cs = getComputedStyle(el); const c = cs.stroke !== 'none' && el.getAttribute('stroke') !== 'none' ? cs.stroke : cs.color
      items.push({ kind: 'icon', desc: desc(el), color: c, op: v.op, rect: [v.r.left, v.r.top, v.r.width, v.r.height] })
      continue
    }
    const txt = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim()
    const isInput = (tag === 'input' || tag === 'textarea') && el.value
    if (txt || isInput) {
      const v = vis(el); if (!v) continue
      const cs = getComputedStyle(el)
      // rectángulo del texto en sí (no de toda la caja)
      let rr = v.r
      if (!isInput) { const rg = document.createRange(); const tn = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); rg.selectNodeContents(tn); const b = rg.getBoundingClientRect(); if (b.width > 1) rr = b }
      items.push({ kind: 'text', desc: desc(el), text: (txt || el.value).slice(0, 40), color: cs.color, op: v.op, size: parseFloat(cs.fontSize), weight: +cs.fontWeight || 400, shadow: cs.textShadow !== 'none', stroke: cs.webkitTextStrokeWidth && parseFloat(cs.webkitTextStrokeWidth) > 0, rect: [rr.left, rr.top, rr.width, rr.height], disabled: !!el.closest('button:disabled,[aria-disabled=true]') })
    }
    if (el.matches('button,a[href],input,select,.totem-card,.cfg-list,.cfg-pick,.cfg-toggle,.cfg-theme,.tvb-queue li,.tvb-recent li,.off-card,.off-visit,[role=button]')) {
      const v = vis(el); if (!v || v.r.width < 24 || v.r.height < 20) continue
      if (el.closest('.cfg-list') && !el.matches('.cfg-list')) continue // las filas de la lista van unidas
      const cs = getComputedStyle(el)
      const bw = Math.max(...['Top', 'Right', 'Bottom', 'Left'].map((s) => parseFloat(cs['border' + s + 'Width']) || 0))
      items.push({ kind: 'box', desc: desc(el), text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 30), border: bw >= 1 && cs.borderTopStyle !== 'none' ? cs.borderTopColor : null, shadow: cs.boxShadow !== 'none', rect: [v.r.left, v.r.top, v.r.width, v.r.height], disabled: el.disabled === true })
    }
  }
  return items
}

// Analiza: compara colores con los píxeles del fondo (captura sin textos ni íconos).
async function analyze(page, items, bgPng, fullPng) {
  return page.evaluate(async ({ items, bg, full }) => {
    const load = (b64) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = 'data:image/png;base64,' + b64 })
    const [ib, ifl] = await Promise.all([load(bg), load(full)])
    const cv = (img) => { const c = new OffscreenCanvas(img.width, img.height); const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height) }
    const B = cv(ib), F = cv(ifl)
    const px = (D, x, y) => { x = Math.max(0, Math.min(D.width - 1, Math.round(x))); y = Math.max(0, Math.min(D.height - 1, Math.round(y))); const i = (y * D.width + x) * 4; return [D.data[i], D.data[i + 1], D.data[i + 2]] }
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    const L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2])
    const CR = (a, b, amb = 0) => { const x = a + amb, y = b + amb; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
    const parse = (s) => { const m = s.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 1] }
    const blend = (fg, a, bg) => [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a))
    const sampleRect = (D, [x, y, w, h], n = 7) => { const out = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) out.push(px(D, x + w * (i + 0.5) / n, y + h * (j + 0.5) / n)); return out }
    const ring = (D, [x, y, w, h], d = 5) => { const out = []; for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; out.push(px(D, x + w * t, y - d), px(D, x + w * t, y + h + d), px(D, x - d, y + h * t), px(D, x + w + d, y + h * t)) } return out }
    const res = []
    for (const it of items) {
      if (it.kind === 'text' || it.kind === 'icon') {
        const c = parse(it.color); const a = (c[3] ?? 1) * it.op
        const bgs = sampleRect(B, it.rect)
        // peor caso: el 15% de fondos más parecidos al texto
        const crs = bgs.map((bg) => { const fg = blend(c, a, bg); return { cr: CR(L(fg), L(bg)), g1: CR(L(fg), L(bg), 0.08), g2: CR(L(fg), L(bg), 0.3), bg } }).sort((p, q) => p.cr - q.cr)
        const w = crs[Math.floor(crs.length * 0.15)]
        const varied = Math.max(...bgs.map(L)) - Math.min(...bgs.map(L)) > 0.15
        res.push({ ...it, cr: +w.cr.toFixed(2), glare: +w.g1.toFixed(2), sun: +w.g2.toFixed(2), bg: 'rgb(' + w.bg.join(',') + ')', varied })
      } else {
        // caja: borde o relleno contra lo que la rodea (en la captura sin textos)
        const out = ring(B, it.rect).map(L).sort((p, q) => p - q); const o = out[Math.floor(out.length / 2)]
        const inner = sampleRect(B, [it.rect[0] + 6, it.rect[1] + 6, Math.max(2, it.rect[2] - 12), Math.max(2, it.rect[3] - 12)], 5).map(L).sort((p, q) => p - q); const i = inner[Math.floor(inner.length / 2)]
        let edge = CR(i, o)
        // borde: píxel justo adentro del borde
        // borde: varias líneas justo adentro (arriba e izquierda); se queda con la más marcada
        let be = 1, e = o
        for (const d of [0.5, 1, 1.5, 2, 3]) for (const side of ['t', 'l']) {
          const v = [...Array(9)].map((_, k) => { const t = 0.2 + 0.6 * (k + 0.5) / 9; return L(side === 't' ? px(B, it.rect[0] + it.rect[2] * t, it.rect[1] + d) : px(B, it.rect[0] + d, it.rect[1] + it.rect[3] * t)) }).sort((p, q) => p - q)[4]
          const c = CR(v, o); if (c > be) { be = c; e = v }
        }
        const best = Math.max(edge, be)
        res.push({ ...it, fill: +edge.toFixed(2), edge: +be.toFixed(2), best: +best.toFixed(2), bestGlare: +Math.max(CR(i, o, 0.08), CR(e, o, 0.08)).toFixed(2), bestSun: +Math.max(CR(i, o, 0.3), CR(e, o, 0.3)).toFixed(2) })
      }
    }
    return res
  }, { items, bg: bgPng.toString('base64'), full: fullPng.toString('base64') })
}

const HIDE = '*:not(svg *){color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important}svg{visibility:hidden!important}input::placeholder{color:transparent!important}'

;(async () => {
  const b = await chromium.launch()
  const all = []
  for (const theme of ONLY) {
    const shots = []
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } })
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message))
    await page.goto(URL + '#totem'); await page.evaluate(({ theme, visits }) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('elvis-totem-offline-settings', JSON.stringify({ theme })); localStorage.setItem('elvis-totem-offline-visits', JSON.stringify(visits)) }, { theme, visits: VISITS })
    const snap = async (name, vp) => {
      if (vp) await page.setViewportSize(vp)
      await page.waitForTimeout(450)
      const full = await page.screenshot(); fs.writeFileSync(`${OUT}/${theme}__${name}.png`, full)
      const items = await page.evaluate(collect)
      const tag = await page.addStyleTag({ content: HIDE }); await page.waitForTimeout(60)
      const bg = await page.screenshot(); fs.writeFileSync(`${OUT}/bg/${theme}__${name}.png`, bg); await tag.evaluate((n) => n.remove())
      const res = await analyze(page, items, bg, full)
      for (const r of res) all.push({ theme, screen: name, ...r })
      shots.push(name)
    }
    // Tótem: recorre el flujo
    await page.reload(); await page.waitForTimeout(900)
    for (let i = 0; i < 9; i++) {
      const step = await page.evaluate(() => document.querySelector('.totem-welcome') ? 'bienvenida' : document.querySelector('.totem-done') ? 'gracias' : document.querySelector('.totem-keypad') ? 'teclado-numeros' : document.querySelector('.totem-keyboard') ? 'teclado-letras-' + (document.querySelector('.totem-step h2')?.textContent || '').slice(0, 12).replace(/\W+/g, '') : document.querySelector('.totem-card') ? 'opciones-' + (document.querySelector('.totem-step h2')?.textContent || '').slice(0, 14).replace(/\W+/g, '') : 'otro')
      if (step === 'otro') { await page.waitForTimeout(800); continue }
      await snap('totem-' + step)
      if (step === 'bienvenida') await page.click('.totem-welcome')
      else if (step === 'gracias') break
      else if (step === 'teclado-numeros') { for (const d of '1123456789') await page.click(`.totem-key:text-is("${d}")`); await page.waitForTimeout(150); await snap('totem-teclado-numeros-lleno'); await page.click('.totem-key-ok') }
      else if (step.startsWith('teclado-letras')) { for (const ch of 'ANA') await page.click(`.totem-kb-key:text-is("${ch}")`); const btn = page.locator('.totem-actions .totem-btn:not(.totem-btn-ghost)'); await btn.click() }
      else { const cards = page.locator('.totem-card'); const n = await cards.count(); await cards.nth(n > 2 ? 1 : 0).click() }
      await page.waitForTimeout(700)
    }
    // Pantalla de turnos
    await page.evaluate(() => { location.hash = 'pantalla' }); await page.waitForTimeout(600)
    await snap('pantalla-turnos-tv', { width: 1920, height: 1080 })
    // Recepción
    await page.evaluate(() => { location.hash = 'recepcion' }); await page.waitForTimeout(500)
    await snap('recepcion', { width: 1280, height: 800 })
    await snap('recepcion-celular', { width: 390, height: 844 })
    // Configuraciones
    const pages = ['', 'totem', 'totem/steps', 'totem/reasons', 'totem/texts', 'board', 'reception', 'sound', 'sound/places', 'look', 'device', 'net', 'security', 'data']
    await page.setViewportSize({ width: 1280, height: 800 })
    for (const pg of pages) {
      await page.evaluate((pg) => { sessionStorage.setItem('off-page', pg); location.hash = 'configuraciones' }, pg); await page.reload(); await page.waitForTimeout(500)
      await snap('config-' + (pg || 'inicio').replace('/', '-'))
      if (pg === 'look') {
        for (let k = 1; k < 4; k++) { await page.evaluate((k) => document.querySelector('.cfg-body').scrollTo(0, k * 700), k); await snap('config-look-' + k) }
        const card = page.locator('.cfg-theme.on, .cfg-theme').first()
        await page.locator('.cfg-theme').filter({ has: page.locator('.cfg-theme-main.on, .on') }).first().locator('text=/Personalizar|Editar/').click().catch(async () => { await card.locator('text=/Personalizar|Editar/').click() })
        await page.waitForTimeout(400); await page.evaluate(() => document.querySelector('.cfg-theme-editor')?.scrollIntoView())
        await snap('config-editor-tema')
        await page.locator('.cfg-swatch-btn').nth(6).click(); await page.waitForTimeout(300); await snap('config-selector-color')
        await page.keyboard.press('Escape')
      }
    }
    await page.evaluate(() => { sessionStorage.setItem('off-page', '') }); await page.reload()
    await snap('config-inicio-celular', { width: 390, height: 844 })
    await page.evaluate(() => { sessionStorage.setItem('off-page', 'look') }); await page.reload()
    await snap('config-look-celular', { width: 390, height: 844 })
    if (errs.length) console.log(theme, 'ERRORES', errs)
    console.log(theme, shots.length, 'pantallas')
    await ctx.close()
  }
  fs.writeFileSync(`${OUT}/results-${ONLY.join('_')}.json`, JSON.stringify(all))
  await b.close()
})()
