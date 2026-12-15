const { chromium } = require('playwright')
const { card } = require('./base')
const grupo = (t, items) => `<div class="fade" style="background:rgba(255,255,255,.04);border:1px solid rgba(232,196,106,.35);border-radius:14px;padding:18px 22px;width:380px">
  <div style="color:#e8c46a;font-size:15px;letter-spacing:3px;font-weight:700;margin-bottom:10px">${t}</div>${items.map((x) => `<div style="font-size:21px;margin:7px 0">✦ ${x}</div>`).join('')}</div>`
;(async () => {
  const b = await chromium.launch()
  await card(b, '10b-resumen', `<h1 class="fade" style="margin-top:0;font-size:42px">Todo lo que hay en el Club</h1>
    <div style="display:flex;gap:22px;margin-top:30px;align-items:flex-start">
    ${grupo('GANAR', ['Adivina qué auto es <div style="color:#a8a8a8;font-size:16px;margin:2px 0 0 26px">Descubrir el auto viendo un detalle</div>', 'Adivina el precio <div style="color:#a8a8a8;font-size:16px;margin:2px 0 0 26px">Acertar cuánto cuesta una unidad</div>', 'Sorteo del mes', 'Rifa de la Corona', 'Puntos y canjes'])}
    ${grupo('ANTES QUE NADIE', ['Subasta privada', 'La preventa del Rey', 'Ofertas especiales'])}
    ${grupo('EN LA AGENCIA', ['Eventos en Elvis', 'Salidas en grupo', 'Pregúntale a Elvis'])}</div>`, 0.9)
  await b.close()
})()
