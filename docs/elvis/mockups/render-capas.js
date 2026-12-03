// Dibuja cada pieza del logo por separado (máscaras blancas sobre transparente, todas alineadas)
// con la tipografía Montserrat real del sitio. Uso: node render-capas.js <carpeta de salida>
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const OUT = process.argv[2]
const ROOT = path.resolve(__dirname, '../../..')
const chunks = path.join(ROOT, '.next/static/chunks')
const css = fs.readdirSync(chunks).filter((f) => f.endsWith('.css')).map((f) => path.join(chunks, f))
  .find((f) => fs.readFileSync(f, 'utf8').includes('font-family:Montserrat'))
if (!css) throw new Error('Falta compilar el sitio (npm run build) para tener la tipografía')

const AE = 'M60.58 118V53a8 8 0 0 1 16 0V118M53.4 86.7H77.95M105.6 45.6H88.58V116.6H105.6M81.2 86.7H105.6'
const S = 14 // px por unidad del logo
const html = `<!doctype html><html><head><link rel="stylesheet" href="file://${css}">
<style>html,body{margin:0;background:transparent}svg{display:block}</style></head><body>
<svg id="s" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 364 104" width="${364 * S}" height="${104 * S}" fill="none">
  <svg x="0" y="0" width="75" height="100" viewBox="50 41 60 80" overflow="visible">
    <path id="ae" d="${AE}" stroke="#fff" stroke-width="2.35" stroke-linejoin="miter" fill="none"/>
  </svg>
  <path id="linea" d="M95 8v84" stroke="#fff" stroke-width="1.5"/>
  <text id="elvis" x="120" y="56" font-family="Montserrat" font-weight="600" font-size="45" fill="#fff" textLength="196" lengthAdjust="spacing">ELVIS</text>
  <text id="auto" x="122" y="91" font-family="Montserrat" font-weight="500" font-size="16.5" fill="#fff" textLength="230" lengthAdjust="spacing">AUTOMOTORES</text>
</svg></body></html>`

;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  const page_ = path.join(OUT, '_capas.html')
  fs.writeFileSync(page_, html)
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] })
  const p = await b.newPage({ viewport: { width: 364 * S, height: 104 * S } })
  await p.goto('file://' + page_)
  await p.evaluate(() => document.fonts.ready)
  const ok = await p.evaluate(() => document.fonts.check('600 45px Montserrat') && [...document.fonts].some((f) => f.family.includes('Montserrat') && f.status === 'loaded'))
  if (!ok) throw new Error('Montserrat no cargó')
  for (const id of ['ae', 'linea', 'elvis', 'auto']) {
    await p.evaluate((id) => ['ae', 'linea', 'elvis', 'auto'].forEach((k) => { document.getElementById(k).style.visibility = k === id ? 'visible' : 'hidden' }), id)
    await p.locator('#s').screenshot({ path: path.join(OUT, `${id}.png`), omitBackground: true })
  }
  fs.unlinkSync(page_)
  await b.close()
  console.log('capas ok', OUT)
})()
