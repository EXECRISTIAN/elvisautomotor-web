// Revisión automática de cómo se ve el tótem offline. Corre sola al final de build.mjs (versión rápida)
// y a mano con todos los temas:  node docs/elvis/totem-offline/revisar.mjs --todo
//
// Abre cada pantalla y cada página de Configuraciones (computadora y celular) y busca:
//   - Bordes dobles: al tocar o seleccionar algo se dibuja más de un contorno (ej.: el buscador con tres anillos).
//   - Tarjetas sin borde: una tarjeta o botón grande que quedó sin fondo ni borde (ej.: la lista de sonidos del recorte).
//   - Poco contraste: texto que no se lee contra su fondo (4,5:1; 3:1 en letras grandes).
//   - Se sale de la pantalla: algo más ancho que la pantalla (aparece barra para el costado).
//   - Texto cortado: un texto que no entra en su caja y queda tapado.
//   - Errores: errores de la página.
// Si encuentra algo, lo lista con la página, el tema y el elemento, y termina con código 1.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const here = path.dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { console.log('Revisión automática: no está Playwright en este equipo, se saltea.'); process.exit(0) }

const ALL = process.argv.includes('--todo')
// --css "<reglas>": agrega estilos antes de revisar (sirve para comprobar que la revisión detecta un error conocido).
const EXTRA_CSS = process.argv.includes('--css') ? process.argv[process.argv.indexOf('--css') + 1] : ''
const FILE = pathToFileURL(path.join(here, 'totem-offline.html')).href
const src = fs.readFileSync(path.join(here, 'SettingsView.tsx'), 'utf8')
const PAGES = JSON.parse(src.match(/const PAGE_KEYS[^[]*(\[[^\]]*\])/)[1].replace(/'/g, '"'))
const THEMES = ALL ? [...fs.readFileSync(path.join(here, 'settings.ts'), 'utf8').matchAll(/^  \{ key: '([a-z]+)', label: '[^']*', vars:/gm)].map((m) => m[1]) : ['elvis', 'claro']
const SIZES = [['computadora', 1280, 800], ['celular', 390, 844]]

// Pantallas: [nombre, hash, página de Configuraciones, pasos extra]
const VIEWS = [
  ...PAGES.map((p) => [`Configuraciones${p ? ' › ' + p : ''}`, 'configuraciones', p, null]),
  ['Configuraciones › sound/edit (con sonido elegido)', 'configuraciones', 'sound/edit', async (pg) => { await pg.locator('.trim .cfg-pick-main').first().click(); await pg.waitForSelector('.trim-wave', { timeout: 4000 }) }],
  ['Configuraciones › look (editor de tema)', 'configuraciones', 'look', async (pg) => { await pg.locator('.cfg-theme').first().locator('text=Personalizar').click(); await pg.waitForTimeout(200) }],
  ['Tótem › bienvenida', 'totem', '', null],
  ['Tótem › cómo te identificás', 'totem', '', async (pg) => { await pg.click('.totem-welcome') }],
  ['Tótem › teclado de números', 'totem', '', async (pg) => { await pg.click('.totem-welcome'); await pg.waitForTimeout(250); await pg.locator('.totem-card').first().click() }],
  ['Tótem › teclado de letras', 'totem', '', async (pg) => { await pg.click('.totem-welcome'); await pg.waitForTimeout(250); await pg.locator('.totem-card').last().click() }],
  ['Pantalla de turnos', 'pantalla', '', null],
  ['Recepción', 'recepcion', '', null],
]

// Se ejecuta dentro de la página: devuelve la lista de problemas encontrados.
function inspect(phone) {
  const out = []
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[hidden],[aria-hidden=true]') }
  const name = (el) => { const cls = [...el.classList].filter((c) => !/^(on|is-|lucide)/.test(c)).slice(0, 2).join('.'); const t = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 40); return `${el.tagName.toLowerCase()}${cls ? '.' + cls : ''}${t ? ` "${t}"` : ''}` }
  const rgba = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [r, g, b, a] }
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const over = (top, bot) => { const a = top[3]; return [0, 1, 2].map((i) => top[i] * a + bot[i] * (1 - a)).concat(1) }
  // Cada forma de dibujar un contorno por separado: línea de foco, sombra y borde.
  const ringOf = (el) => { const cs = getComputedStyle(el); return [cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 ? cs.outlineColor + cs.outlineWidth : '', cs.boxShadow, parseFloat(cs.borderTopWidth) > 0 ? cs.borderTopColor + cs.borderTopWidth : ''] }

  // 1) Bordes dobles al seleccionar.
  const focusables = [...document.querySelectorAll('.cfg input:not([type=file]):not([type=range]), .cfg button, .cfg select, .totem button, .totem input')].filter(vis).slice(0, 120)
  for (const el of focusables) {
    const chain = [el, el.parentElement, el.parentElement?.parentElement].filter(Boolean)
    const before = chain.map(ringOf)
    el.focus({ focusVisible: true, preventScroll: true })
    if (document.activeElement !== el) continue
    // Cuenta los contornos que aparecen al seleccionar (en el elemento y en sus dos contenedores).
    const rings = chain.reduce((n, node, i) => n + ringOf(node).filter((v, j) => v !== before[i][j] && v && v !== 'none').length, 0)
    el.blur()
    if (rings > 1) out.push(['Bordes dobles', name(el), `${rings} contornos a la vez al seleccionarlo`])
  }

  // 2) Tarjetas o botones grandes sin fondo ni borde (se ven como texto suelto).
  for (const el of document.querySelectorAll('.cfg-pick, .cfg-toggle, .cfg-choice, .cfg-stepper, .cfg-list, .totem-card, .trim-btn, .cfg-primary, .cfg-ghost')) {
    if (!vis(el)) continue
    const cs = getComputedStyle(el)
    const bg = rgba(cs.backgroundColor)
    const border = ['Top', 'Right', 'Bottom', 'Left'].some((s) => parseFloat(cs[`border${s}Width`]) > 0 && cs[`border${s}Style`] !== 'none' && (rgba(cs[`border${s}Color`])?.[3] ?? 0) > 0)
    if (!border && (!bg || bg[3] === 0) && cs.boxShadow === 'none' && cs.backgroundImage === 'none') out.push(['Tarjeta sin borde', name(el), 'sin fondo ni borde: parece texto suelto'])
  }

  // 3) Poco contraste del texto (sobre fondos lisos; sobre fotos lo mide el repaso visual con capturas).
  const seen = new Set()
  for (const el of document.querySelectorAll('.cfg *, .totem *')) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
    if (!vis(el) || el.closest('button:disabled, input:disabled, .cfg-dim, [data-decor]')) continue
    const cs = getComputedStyle(el)
    let fg = rgba(cs.color); if (!fg) continue
    // El fondo real es lo que está DEBAJO del texto en pantalla (no siempre su contenedor: etiquetas flotantes, capas de foto).
    const r = el.getBoundingClientRect()
    const stack = document.elementsFromPoint(Math.min(innerWidth - 1, r.left + Math.min(r.width / 2, 12)), r.top + r.height / 2)
    const at = stack.findIndex((n) => n === el || el.contains(n))
    if (at < 0) continue
    let bg = null, photo = false, alpha = 1
    for (let n = el; n; n = n.parentElement) alpha *= parseFloat(getComputedStyle(n).opacity)
    for (const n of stack.slice(at)) {
      if (n !== el && n.contains(el) === false && el.contains(n)) continue
      const s = getComputedStyle(n)
      // Fotos de fondo: también las que van en ::before / ::after (no aparecen en elementsFromPoint).
      if (s.backgroundImage !== 'none' || ['::before', '::after'].some((p) => getComputedStyle(n, p).backgroundImage !== 'none') || n.tagName === 'IMG' || n.tagName === 'CANVAS' || n.tagName === 'VIDEO') { photo = true; break }
      const c = rgba(s.backgroundColor)
      if (c && c[3] > 0) { bg = bg ? over(bg, c) : c; if (c[3] >= 1) break }
    }
    if (photo || alpha < 0.95) continue
    bg = bg && bg[3] >= 1 ? bg : over(bg || [0, 0, 0, 0], rgba(getComputedStyle(document.body).backgroundColor) || [0, 0, 0, 1])
    fg = over(fg, bg)
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x)
    const ratio = (a + 0.05) / (b + 0.05)
    const size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight) >= 700
    const min = size >= 24 || (bold && size >= 18.6) ? 3 : 4.5
    const key = name(el)
    if (ratio < min && !seen.has(key)) { seen.add(key); out.push(['Poco contraste', key, `${ratio.toFixed(1)}:1 (mínimo ${min}:1)`]) }
  }

  // 4) Se sale de la pantalla.
  if (document.scrollingElement.scrollWidth > innerWidth + 1) out.push(['Se sale de la pantalla', 'página', `mide ${document.scrollingElement.scrollWidth}px de ancho en una pantalla de ${innerWidth}px`])
  for (const el of document.querySelectorAll('.cfg-body *, .totem *')) {
    if (!vis(el)) continue
    const r = el.getBoundingClientRect()
    if (r.right > innerWidth + 2 && r.left < innerWidth) {
      let clipped = false
      for (let n = el.parentElement; n; n = n.parentElement) { const s = getComputedStyle(n); if (/(auto|scroll|hidden|clip)/.test(s.overflowX) && n.getBoundingClientRect().right <= innerWidth + 2) { clipped = true; break } }
      if (!clipped) { out.push(['Se sale de la pantalla', name(el), `termina en ${Math.round(r.right)}px; la pantalla mide ${innerWidth}px`]); break }
    }
  }

  // 5) Texto cortado dentro de su caja.
  for (const el of document.querySelectorAll('.cfg b, .cfg small, .cfg span, .cfg button, .totem button, .totem h1, .totem h2, .totem p')) {
    if (!vis(el) || !el.textContent.trim() || el.children.length) continue
    const cs = getComputedStyle(el)
    if (!/(hidden|clip)/.test(cs.overflowX) && cs.textOverflow !== 'ellipsis') continue
    if (el.scrollWidth > el.clientWidth + 2) out.push(['Texto cortado', name(el), 'el texto no entra en su caja'])
  }
  return out
}

const t0 = Date.now()
const browser = await chromium.launch()
const found = new Map()
const add = (kind, what, detail, where) => { const k = `${kind}|${what}`; if (!found.has(k)) found.set(k, { kind, what, detail, where: new Set() }); found.get(k).where.add(where) }
for (const theme of THEMES) {
  for (const [size, w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } })
    const pg = await ctx.newPage()
    let errs = []
    pg.on('pageerror', (e) => errs.push(e.message))
    for (const [label, hash, page, steps] of VIEWS) {
      errs = []
      const where = `${label} · ${theme} · ${size}`
      try {
        await pg.goto(`${FILE}#${hash}`)
        await pg.evaluate(({ theme, page }) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('elvis-totem-offline-settings', JSON.stringify({ theme })); if (page) sessionStorage.setItem('off-page', page) }, { theme, page })
        await pg.reload(); await pg.waitForTimeout(350)
        if (EXTRA_CSS) await pg.addStyleTag({ content: EXTRA_CSS })
        if (steps) { await steps(pg); await pg.waitForTimeout(250) }
        await pg.keyboard.press('Shift')
        for (const [kind, what, detail] of await pg.evaluate(inspect, size === 'celular')) add(kind, what, detail, where)
      } catch (e) { add('No se pudo revisar', label, String(e.message).split('\n')[0], where) }
      for (const m of errs) add('Error de la página', m.slice(0, 80), '', where)
    }
    await ctx.close()
  }
}
await browser.close()

const list = [...found.values()]
const secs = Math.round((Date.now() - t0) / 1000)
const scope = `${VIEWS.length} pantallas × ${THEMES.length} ${THEMES.length === 1 ? 'tema' : 'temas'} × computadora y celular, ${secs} s`
if (!list.length) { console.log(`Revisión automática: sin problemas (${scope}).`); process.exit(0) }
console.log(`\nRevisión automática: ${list.length} ${list.length === 1 ? 'problema' : 'problemas'} (${scope})`)
for (const kind of [...new Set(list.map((x) => x.kind))]) {
  console.log(`\n■ ${kind}`)
  for (const x of list.filter((y) => y.kind === kind)) {
    const w = [...x.where]
    console.log(`  - ${x.what}${x.detail ? ' — ' + x.detail : ''}\n      en ${w.slice(0, 3).join(' | ')}${w.length > 3 ? ` y ${w.length - 3} más` : ''}`)
  }
}
process.exit(1)
