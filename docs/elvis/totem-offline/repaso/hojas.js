// Hojas de comparación: cada pantalla con los 10 temas lado a lado.
const { chromium } = require('playwright')
const fs = require('fs')
const D = __dirname + '/v2'
const THEMES = ['elvis', 'chapa', 'fuego', 'grafito', 'azul', 'verde', 'dorado', 'blanco', 'claro', 'contraste']
const screens = [...new Set(fs.readdirSync(D).filter((f) => f.endsWith('.png')).map((f) => f.split('__')[1].replace('.png', '')))]
fs.mkdirSync(D + '/sheets', { recursive: true })
;(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2000, height: 800 } })
  for (const s of screens) {
    const html = `<style>body{margin:0;background:#888;font:bold 22px sans-serif;display:grid;grid-template-columns:repeat(5,1fr);gap:8px;padding:8px}figure{margin:0}img{width:100%;display:block;border:1px solid #000}figcaption{background:#000;color:#fff;padding:4px 8px}</style>` +
      THEMES.filter((t) => fs.existsSync(`${D}/${t}__${s}.png`)).map((t) => `<figure><figcaption>${t}</figcaption><img src="file://${D}/${t}__${s}.png"></figure>`).join('')
    fs.writeFileSync('/tmp/sheet.html', html)
    await p.goto('file:///tmp/sheet.html'); await p.waitForTimeout(300)
    await p.screenshot({ path: `${D}/sheets/${s}.png`, fullPage: true })
  }
  await b.close(); console.log(screens.length, 'hojas')
})()
