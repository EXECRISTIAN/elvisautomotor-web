// Resume los hallazgos: agrupa por (elemento, problema) y muestra en qué temas/pantallas pasa.
const fs = require('fs')
const D = __dirname + '/v2'
const all = fs.readdirSync(D).filter((f) => f.startsWith('results-')).flatMap((f) => JSON.parse(fs.readFileSync(D + '/' + f)))
const big = (x) => x.size >= 24 || (x.size >= 18.6 && x.weight >= 700)
const key = (x) => x.desc.split(' > ').slice(-2).join(' > ').replace(/\.(on|is-\w+|open)\b/g, '')
const groups = {}
const add = (cat, x, val) => { const k = cat + ' | ' + key(x) + (x.kind === 'text' && x.text.length < 6 ? ' "' + x.text + '"' : ''); (groups[k] ??= { cat, items: [] }).items.push({ ...x, val }) }
for (const x of all) {
  if (x.screen === 'config-selector-color' && x.kind !== 'box') continue // el selector tapa cosas a propósito
  if (x.kind === 'text') {
    const need = big(x) ? 3 : 4.5
    if (x.disabled) { if (x.cr < 2) add('T-deshabilitado-invisible', x, x.cr); continue }
    if (x.cr < need) add(x.cr < 2 ? 'T1-texto-casi-invisible' : 'T2-texto-bajo-contraste', x, x.cr)
    else if (x.glare < (big(x) ? 2.2 : 3)) add('T3-se-pierde-con-luz-ambiente', x, x.glare)
    else if (x.sun < (big(x) ? 1.6 : 2)) add('T4-se-pierde-al-sol', x, x.sun)
    if (x.size < 13) add('T5-letra-muy-chica', x, x.size)
  } else if (x.kind === 'icon') {
    if (x.cr < 3) add(x.cr < 1.6 ? 'I1-icono-invisible' : 'I2-icono-bajo-contraste', x, x.cr)
    else if (x.glare < 2) add('I3-icono-se-pierde-con-luz', x, x.glare)
  } else {
    if (x.disabled) continue
    if (x.best < 1.25 && !x.shadow) add('B1-boton-sin-contorno', x, x.best)
    else if (x.bestGlare < 1.15 && !x.shadow) add('B2-contorno-se-pierde-con-luz', x, x.bestGlare)
  }
}
const rows = Object.entries(groups).map(([k, g]) => ({ k, cat: g.cat, n: g.items.length, themes: [...new Set(g.items.map((i) => i.theme))], screens: [...new Set(g.items.map((i) => i.screen))], worst: g.items.sort((a, b) => a.val - b.val)[0] }))
rows.sort((a, b) => a.cat.localeCompare(b.cat) || b.themes.length - a.themes.length)
let out = ''
for (const r of rows) out += `${r.k}\n   n=${r.n} temas=${r.themes.join(',')}\n   pantallas=${r.screens.slice(0, 6).join(',')}${r.screens.length > 6 ? '…+' + (r.screens.length - 6) : ''}\n   peor=${r.worst.val} (${r.worst.theme}/${r.worst.screen}) ${r.worst.text ? JSON.stringify(r.worst.text) : ''} color=${r.worst.color || r.worst.border || ''} fondo=${r.worst.bg || ''}\n`
fs.writeFileSync(D + '/report.txt', out)
// Resumen por tema
const per = {}
for (const r of rows) for (const it of groups[r.k].items) { (per[it.theme] ??= {})[r.cat.slice(0, 2)] = ((per[it.theme] ??= {})[r.cat.slice(0, 2)] || 0) + 1 }
console.log(JSON.stringify(per, null, 0).replace(/},/g, '},\n'))
console.log(rows.length, 'grupos')
