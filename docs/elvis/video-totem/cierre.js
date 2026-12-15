const { chromium } = require('playwright'); const { card } = require('./base')
;(async () => { const b = await chromium.launch()
await card(b, '07-cierre', `<h1 class="fade" style="margin-top:0">Tótem de bienvenida</h1>
<ul><li class="fade"><b>1</b> El cliente se registra en segundos</li><li class="fade"><b>2</b> Recibe su código de turno</li><li class="fade"><b>3</b> Lo llaman al box, con aviso en la tele</li></ul>
<div class="line fade"></div><h1 class="fade gold" style="font-size:52px;margin-top:26px">¡Gracias, Elvis!</h1>`)
await b.close() })()
