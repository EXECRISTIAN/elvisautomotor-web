/*
 * Asistente de configuración del Smart TV. Corre dentro de la app de Android TV (con el puente
 * window.ElvisAndroid: red, búsqueda en la red local, actualizaciones) o en el navegador del TV
 * (servido por el mismo sistema en /tv-app/).
 */
(function () {
  'use strict'

  var A = window.ElvisAndroid || null
  var APP = (function () { try { return A ? JSON.parse(A.appInfo()) : {} } catch (e) { return {} } })()
  var IN_APP = Boolean(A)
  var STORE_KEY = 'elvis-tv'

  var THEMES = [
    { value: 'dark', label: 'Oscuro', hint: 'Negro con acentos neón', colors: { bg: '#070707', panel: '#121212', text: '#f5f3ee', accent: '#fff459' } },
    { value: 'light', label: 'Claro', hint: 'Para salones con mucha luz', colors: { bg: '#f4f2ec', panel: '#ffffff', text: '#161512', accent: '#c23a00' } },
    { value: 'yellow', label: 'Amarillo', hint: 'Amarillo Elvis, letras negras', colors: { bg: '#ffe94d', panel: '#fff6b0', text: '#141209', accent: '#141209' } },
    { value: 'custom', label: 'Personalizado', hint: 'Elegís los colores', colors: null }
  ]
  var BG_SWATCHES = ['#070707', '#10151f', '#0b2a1d', '#2a0b0b', '#f4f2ec', '#ffffff', '#ffe94d', '#e9eef5']
  var ACCENT_SWATCHES = ['#fff459', '#e83000', '#3ddc84', '#38bdf8', '#a78bfa', '#f472b6', '#ffffff', '#141209', '#c23a00', '#0f766e']
  var ORIENTATIONS = [
    { value: 'landscape', label: 'Horizontal', hint: 'El TV como viene' },
    { value: 'portrait-right', label: 'Vertical, girado a la derecha', hint: 'La parte de arriba del TV quedó a la derecha' },
    { value: 'portrait-left', label: 'Vertical, girado a la izquierda', hint: 'La parte de arriba del TV quedó a la izquierda' }
  ]
  var VIEWS = [
    { value: 'board', label: 'Pantalla de turnos', hint: 'Quién sigue y a quién se llama, para la sala de espera' },
    { value: 'totem', label: 'Tótem de registro', hint: 'Los clientes se anotan con el control remoto, teclado o mouse' }
  ]
  var STEPS = ['welcome', 'connect', 'pair', 'orientation', 'view', 'look', 'name', 'updates', 'done']

  // ---------------------------------------------------------------- datos guardados

  function load() {
    try { return JSON.parse((A ? A.getPrefs() : localStorage.getItem(STORE_KEY)) || '{}') || {} } catch (e) { return {} }
  }
  function save() {
    var text = JSON.stringify(prefs)
    try { if (A) A.setPrefs(text); else localStorage.setItem(STORE_KEY, text) } catch (e) { /* sin almacenamiento */ }
  }
  function randomId(n) {
    var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'
    var out = ''
    var bytes = new Uint8Array(n)
    ;(window.crypto || window.msCrypto).getRandomValues(bytes)
    for (var i = 0; i < n; i++) out += chars[bytes[i] % 64]
    return out
  }

  var prefs = load()
  if (!prefs.deviceId) prefs.deviceId = randomId(32)
  if (!prefs.secret) prefs.secret = randomId(48)
  if (prefs.autoUpdates === undefined) prefs.autoUpdates = true
  if (!prefs.orientation) prefs.orientation = 'landscape'
  save()

  var state = { step: 'welcome', menu: false, device: null, found: [], scanning: false, pair: null, error: '', pollTimer: null }

  // ---------------------------------------------------------------- red y servidor

  function fetchJson(url, options, timeoutMs) {
    options = options || {}
    var ctrl = window.AbortController ? new AbortController() : null
    var timer = ctrl ? setTimeout(function () { ctrl.abort() }, timeoutMs || 8000) : null
    if (ctrl) options.signal = ctrl.signal
    return fetch(url, options).then(function (r) {
      if (timer) clearTimeout(timer)
      return r.json().catch(function () { return {} }).then(function (body) {
        if (!r.ok) { var e = new Error((body && body.error && body.error.message) || ('Error ' + r.status)); e.status = r.status; throw e }
        return body
      })
    }, function (e) {
      if (timer) clearTimeout(timer)
      throw new Error(e && e.name === 'AbortError' ? 'No respondió a tiempo.' : 'No se pudo conectar.')
    })
  }

  function cleanServer(raw) {
    var text = String(raw || '').trim().replace(/\/+$/, '')
    if (!text) return ''
    if (!/^https?:\/\//i.test(text)) text = (/^(\d+\.){3}\d+(:\d+)?$/.test(text) || /:\d+$/.test(text) ? 'http://' : 'https://') + text
    return text
  }

  function hello(server) {
    return fetchJson(server + '/api/tv/hello', {}, 5000).then(function (body) {
      if (body.app !== 'elvis-automotores') throw new Error('Esa dirección no es el sistema de Elvis.')
      return { url: server, name: body.name || 'Elvis Automotores' }
    })
  }

  function api(path, method, body) {
    var headers = { 'Content-Type': 'application/json' }
    if (prefs.token) headers.Authorization = 'Bearer ' + prefs.token
    return fetchJson(prefs.server + '/api/tv/' + path, { method: method || 'GET', headers: headers, body: body ? JSON.stringify(body) : undefined })
  }

  function networkInfo() {
    try { return A ? JSON.parse(A.networkInfo()) : { type: navigator.onLine === false ? 'none' : 'unknown' } } catch (e) { return {} }
  }

  function renderNet() {
    var n = networkInfo()
    var label = n.type === 'wifi' ? 'Wi-Fi' + (n.ssid ? ' <b>' + esc(n.ssid) + '</b>' : '') : n.type === 'ethernet' ? 'Cable de red (LAN)' : n.type === 'none' ? '<span class="err">Sin red</span>' : 'Navegador'
    document.getElementById('net').innerHTML = label + (n.ip ? ' · ' + esc(n.ip) : '') + (prefs.server ? '<br>' + esc(prefs.serverName || prefs.server) : '')
  }

  // ---------------------------------------------------------------- orientación del asistente

  function layout() {
    var stage = document.getElementById('stage')
    var frame = document.getElementById('frame')
    var W = stage.clientWidth
    var H = stage.clientHeight
    var o = prefs.orientation || 'landscape'
    // Si el navegador ya está en vertical (TV que gira la imagen solo) no se rota de nuevo.
    if (o !== 'landscape' && H > W) o = 'landscape'
    if (o === 'landscape') { frame.style.width = W + 'px'; frame.style.height = H + 'px'; frame.style.transform = 'none' }
    // TV girado a la derecha (su parte de arriba quedó a la derecha): el contenido gira al revés, a la izquierda.
    if (o === 'portrait-right') { frame.style.width = H + 'px'; frame.style.height = W + 'px'; frame.style.transform = 'translateY(' + H + 'px) rotate(-90deg)' }
    if (o === 'portrait-left') { frame.style.width = H + 'px'; frame.style.height = W + 'px'; frame.style.transform = 'translateX(' + W + 'px) rotate(90deg)' }
  }
  window.addEventListener('resize', layout)

  // ---------------------------------------------------------------- utilidades de pantalla

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) }
  function $(sel) { return document.querySelector(sel) }
  function on(sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), function (el) { el.addEventListener('click', function () { fn(el) }) }) }

  function paint(html, focusSel) {
    clearTimeout(state.pollTimer)
    var app = document.getElementById('app')
    app.innerHTML = html
    var steps = document.getElementById('steps')
    var idx = STEPS.indexOf(state.step)
    steps.innerHTML = state.menu ? '' : STEPS.map(function (s, i) { return '<li class="' + (i < idx ? 'is-done' : i === idx ? 'is-now' : '') + '"></li>' }).join('')
    renderNet()
    // Se resuelve después: el paso puede agregar contenido (formulario manual, resultados) tras pintar.
    setTimeout(function () {
      if (document.getElementById('app') !== app || app.contains(document.activeElement) && document.activeElement !== app && document.activeElement.classList.contains('etv-focus') && !focusSel) return
      var target = (focusSel && app.querySelector(focusSel)) || app.querySelector('[autofocus]') || app.querySelector('.is-on') || app.querySelector('button,input')
      if (target) window.ElvisTvKit.focus(target)
    }, 30)
  }

  function nav(back, next, nextLabel) {
    return '<div class="btns">' +
      (back ? '<button class="btn btn-ghost" id="back" type="button">← Volver</button>' : '') +
      '<button class="btn" id="next" type="button">' + (nextLabel || 'Siguiente →') + '</button></div>'
  }

  function go(step) {
    state.step = step
    state.error = ''
    render()
  }
  function nextStep() {
    if (state.menu) return showMenu()
    go(STEPS[Math.min(STEPS.length - 1, STEPS.indexOf(state.step) + 1)])
  }
  function prevStep() {
    if (state.menu) return showMenu()
    var i = STEPS.indexOf(state.step)
    if (i > 0) go(STEPS[i - 1])
  }
  function bindNav() {
    if ($('#back')) $('#back').addEventListener('click', prevStep)
  }

  function saveDevice(changes) {
    return api('device', 'PATCH', changes).then(function (body) {
      state.device = body.screen
      return body
    })
  }

  // ---------------------------------------------------------------- pasos

  function render() {
    var fn = {
      welcome: stepWelcome, connect: stepConnect, pair: stepPair, orientation: stepOrientation,
      view: stepView, look: stepLook, name: stepName, updates: stepUpdates, done: stepDone
    }[state.step]
    fn()
  }

  function stepWelcome() {
    var n = networkInfo()
    paint(
      '<h1>Configuremos esta pantalla</h1>' +
      '<p class="lead">En unos pasos la conectamos con el sistema de Elvis Automotores, elegís cómo está colgado el TV y cómo se ve.</p>' +
      (n.type === 'none' ? '<p class="err">El TV no tiene conexión. Conectalo por Wi-Fi o con un cable de red.</p>' : '') +
      '<div class="btns">' +
      (IN_APP ? '<button class="btn btn-ghost" id="wifi" type="button">Configurar Wi-Fi o red</button>' : '') +
      '<button class="btn" id="next" type="button" autofocus>Comenzar →</button></div>' +
      '<p class="small">Podés manejarlo con el control remoto (flechas y OK), un teclado o un mouse. Para escribir aparece un teclado en pantalla.</p>'
    )
    if ($('#wifi')) $('#wifi').addEventListener('click', function () { A.openWifiSettings() })
    $('#next').addEventListener('click', nextStep)
  }

  function stepConnect() {
    paint(
      '<h1>Conexión con el sistema</h1>' +
      '<p class="lead">Elegí cómo encontrar el sistema de Elvis en la red.</p>' +
      '<div class="grid g2">' +
      '<button class="card' + (state.connectMode !== 'manual' ? ' is-on' : '') + '" id="auto" type="button"><strong>Automática</strong><span>Busca el sistema en la red del local' + (prefs.provisioningUrl || APP.provisioningUrl ? ' y en el punto de configuración' : '') + '.</span></button>' +
      '<button class="card' + (state.connectMode === 'manual' ? ' is-on' : '') + '" id="manual" type="button"><strong>Manual</strong><span>Escribís la dirección (por ejemplo 192.168.1.20:3000 o elvisautomotores.com).</span></button>' +
      '</div><div id="connect-body" class="list"></div>' +
      '<div class="btns"><button class="btn btn-ghost" id="back" type="button">← Volver</button></div>',
      state.connectMode === 'manual' ? '#server' : null
    )
    bindNav()
    $('#auto').addEventListener('click', function () { state.connectMode = 'auto'; stepConnect(); autoSearch() })
    $('#manual').addEventListener('click', function () { state.connectMode = 'manual'; stepConnect(); manualForm() })
    if (state.connectMode === 'manual') manualForm()
    else if (state.found.length || state.scanning) showFound()
  }

  function showFound() {
    var body = $('#connect-body')
    if (!body) return
    var html = state.found.map(function (f, i) {
      return '<button class="row' + (f.url === prefs.server ? ' is-on' : '') + '" type="button" data-pick="' + i + '"><span>' + esc(f.name) + '<small>' + esc(f.url) + (f.via ? ' · ' + esc(f.via) : '') + '</small></span><span class="found">Conectar →</span></button>'
    }).join('')
    if (state.scanning) html += '<div class="status"><span class="spin"></span>Buscando en la red…</div>'
    else if (!state.found.length) html += '<p class="err">' + esc(state.error || 'No encontramos el sistema. Probá con la conexión manual.') + '</p>'
    body.innerHTML = html
    on('[data-pick]', function (el) { choose(state.found[Number(el.getAttribute('data-pick'))]) })
    var first = body.querySelector('[data-pick]')
    if (first && !state.scanning) window.ElvisTvKit.focus(first)
  }

  function addFound(entry) {
    if (state.found.some(function (f) { return f.url === entry.url })) return
    state.found.push(entry)
    showFound()
  }

  /** Busca el sistema: punto de configuración, dirección de fábrica, este mismo servidor y la red local. */
  function autoSearch() {
    state.found = []
    state.scanning = true
    state.error = ''
    showFound()
    var jobs = []
    var provisioning = prefs.provisioningUrl || APP.provisioningUrl
    if (provisioning) {
      jobs.push(fetchJson(provisioning, {}, 8000).then(function (m) {
        if (m && m.server && m.server.url) return hello(cleanServer(m.server.url)).then(function (f) { f.via = 'punto de configuración'; addFound(f) })
      }).catch(function () {}))
    }
    if (APP.defaultServer) jobs.push(hello(cleanServer(APP.defaultServer)).then(function (f) { f.via = 'dirección de fábrica'; addFound(f) }).catch(function () {}))
    if (!IN_APP && /^https?:/.test(location.protocol)) jobs.push(hello(location.origin).then(function (f) { f.via = 'este servidor'; addFound(f) }).catch(function () {}))
    if (IN_APP && A.startScan) {
      jobs.push(new Promise(function (resolve) {
        window.ElvisTvSetup.onScanResult = function (json) { try { var f = JSON.parse(json); f.via = 'red local'; addFound(f) } catch (e) {} }
        window.ElvisTvSetup.onScanDone = resolve
        A.startScan()
        setTimeout(resolve, 40000)
      }))
    }
    Promise.all(jobs).then(function () {
      state.scanning = false
      showFound()
    })
  }

  function manualForm() {
    var body = $('#connect-body')
    body.innerHTML =
      '<div class="field"><label for="server">Dirección del sistema</label>' +
      '<input id="server" data-osk="url" autocomplete="off" spellcheck="false" maxlength="200" value="' + esc(prefs.server || '') + '" placeholder="192.168.1.20:3000">' +
      '<span class="small">Con OK se abre el teclado en pantalla. La dirección la ves en Panel → Tótem → Pantallas.</span></div>' +
      '<div class="btns"><button class="btn" id="test" type="button">Probar y conectar</button></div><div id="manual-msg"></div>'
    $('#test').addEventListener('click', function () {
      var url = cleanServer($('#server').value)
      if (!url) return
      $('#manual-msg').innerHTML = '<div class="status"><span class="spin"></span>Probando ' + esc(url) + '…</div>'
      hello(url).then(choose, function (e) { $('#manual-msg').innerHTML = '<p class="err">' + esc(e.message) + '</p>' })
    })
    window.ElvisTvKit.focus($('#server'))
  }

  function choose(found) {
    if (prefs.server !== found.url) { prefs.token = ''; state.device = null }
    prefs.server = found.url
    prefs.serverName = found.name
    save()
    go('pair')
  }

  function stepPair() {
    if (prefs.token) {
      paint('<h1>Vinculando…</h1><div class="status"><span class="spin"></span>Comprobando la vinculación</div>')
      return api('device').then(function (body) {
        state.device = body.screen
        if (state.menu) showMenu(); else go('orientation')
      }, function (e) {
        if (e.status === 401) { prefs.token = ''; save(); return stepPair() }
        paint('<h1>Sin conexión</h1><p class="err">' + esc(e.message) + '</p>' + nav(true, true, 'Reintentar'), '#next')
        bindNav()
        $('#next').addEventListener('click', stepPair)
      })
    }
    paint('<h1>Vincular la pantalla</h1><div class="status"><span class="spin"></span>Pidiendo un código…</div>')
    api('pair', 'POST', { deviceId: prefs.deviceId, secret: prefs.secret, platform: IN_APP ? 'android-tv' : 'browser', model: APP.model || navigator.userAgent.slice(0, 80), appVersion: APP.versionName || 'web', name: '' })
      .then(function (res) {
        state.pair = res
        if (res.status === 'active') return pollPair(true)
        showCode()
      }, function (e) {
        paint('<h1>No se pudo vincular</h1><p class="err">' + esc(e.message) + '</p><div class="btns"><button class="btn btn-ghost" id="back" type="button">← Volver</button><button class="btn" id="retry" type="button">Reintentar</button></div>')
        bindNav(); $('#retry').addEventListener('click', stepPair)
      })
  }

  function showCode() {
    var code = String(state.pair.code || '')
    var digits = code.split('').map(function (d, i) { return (i === 3 ? '<span class="gap"></span>' : '') + '<b>' + d + '</b>' }).join('')
    paint(
      '<h1>Ingresá este código en el panel</h1>' +
      '<div class="code" aria-label="Código ' + esc(code) + '">' + digits + '</div>' +
      '<p class="lead">En la computadora: <b>Panel → Tótem → Pantallas → Vincular pantalla</b>. Esta pantalla sigue sola cuando lo ingreses.</p>' +
      '<div class="status"><span class="spin"></span>Esperando la vinculación · el código vence en 15 minutos</div>' +
      '<div class="btns"><button class="btn btn-ghost" id="back" type="button">← Cambiar de sistema</button><button class="btn btn-ghost" id="newcode" type="button">Pedir otro código</button></div>'
    )
    bindNav()
    $('#newcode').addEventListener('click', stepPair)
    state.pollTimer = setTimeout(function () { pollPair(false) }, 3000)
  }

  function pollPair(immediate) {
    return api('pair/status', 'POST', { deviceId: prefs.deviceId, secret: prefs.secret }).then(function (res) {
      if (res.status === 'active' && res.token) {
        prefs.token = res.token
        save()
        return api('device').then(function (body) {
          state.device = body.screen
          paint('<h1>¡Pantalla vinculada!</h1><p class="lead">Ahora elegí cómo se ve.</p>' + nav(false, true))
          $('#next').addEventListener('click', function () { go('orientation') })
        })
      }
      if (res.status === 'expired') return stepPair()
      if (res.status === 'disabled' || res.status === 'unknown') {
        paint('<h1>No se pudo vincular</h1><p class="err">' + (res.status === 'disabled' ? 'La pantalla está desactivada en el panel.' : 'El sistema no reconoce este TV. Pedí un código nuevo.') + '</p>' + nav(true, true, 'Pedir otro código'))
        bindNav(); $('#next').addEventListener('click', stepPair); return
      }
      if (state.step === 'pair' && !immediate) state.pollTimer = setTimeout(function () { pollPair(false) }, 3000)
      else if (immediate) showCode()
    }, function () {
      if (state.step === 'pair') state.pollTimer = setTimeout(function () { pollPair(false) }, 5000)
    })
  }

  function ensureDevice(fn) {
    if (state.device) return fn()
    if (!prefs.token) return go('pair')
    paint('<div class="status"><span class="spin"></span>Cargando…</div>')
    api('device').then(function (body) { state.device = body.screen; fn() }, function () { go('pair') })
  }

  function cards(list, current, cls) {
    return '<div class="grid ' + cls + '">' + list.map(function (o) {
      return '<button class="card' + (o.value === current ? ' is-on' : '') + '" type="button" data-value="' + o.value + '">' + (o.extra || '') + '<strong>' + esc(o.label) + '</strong><span>' + esc(o.hint) + '</span></button>'
    }).join('') + '</div>'
  }

  function stepOrientation() {
    ensureDevice(function () {
      var current = state.device.orientation || prefs.orientation
      paint(
        '<h1>¿Cómo está colgado el TV?</h1>' +
        '<p class="lead">Al elegir, esta pantalla gira para que la veas derecha.</p>' +
        cards(ORIENTATIONS.map(function (o) { return { value: o.value, label: o.label, hint: o.hint, extra: '<div class="orient"><i class="o-' + o.value + '"></i></div>' } }), current, 'g3') +
        nav(!state.menu, true, state.menu ? 'Guardar' : 'Siguiente →')
      )
      bindNav()
      on('[data-value]', function (el) {
        prefs.orientation = el.getAttribute('data-value'); save(); layout()
        state.device.orientation = prefs.orientation
        stepOrientation()
      })
      $('#next').addEventListener('click', function () { saveDevice({ orientation: prefs.orientation }).then(nextStep, showError) })
    })
  }

  function stepView() {
    ensureDevice(function () {
      paint('<h1>¿Qué va a mostrar?</h1>' + cards(VIEWS, state.device.view, 'g2') + nav(!state.menu, true, state.menu ? 'Guardar' : 'Siguiente →'))
      bindNav()
      on('[data-value]', function (el) { state.device.view = el.getAttribute('data-value'); stepView() })
      $('#next').addEventListener('click', function () { saveDevice({ view: state.device.view }).then(nextStep, showError) })
    })
  }

  function stepLook() {
    ensureDevice(function () {
      var d = state.device
      var themeCards = THEMES.map(function (t) {
        var c = t.colors || d.colors
        return { value: t.value, label: t.label, hint: t.hint, extra: '<div class="mini" style="background:' + c.bg + ';color:' + c.accent + '">A007</div>' }
      })
      var custom = d.theme === 'custom'
      var bgOptions = [
        { value: 'none', label: 'Sin imagen', hint: 'Solo el color del tema' },
        { value: 'upload', label: 'Imagen del panel', hint: d.hasUpload ? 'La que se subió en el panel' : 'Todavía no se subió ninguna' },
        { value: 'url', label: 'Dirección de una imagen', hint: 'https://… (JPG o PNG)' }
      ]
      paint(
        '<h1>Apariencia</h1>' +
        cards(themeCards, d.theme, 'g4') +
        (custom ?
          '<h2>Color de fondo</h2><div class="swatches" data-kind="bg">' + BG_SWATCHES.map(function (c) { return '<button type="button" class="swatch' + (d.colors.bg === c ? ' is-on' : '') + '" data-color="' + c + '" style="background:' + c + '" aria-label="Fondo ' + c + '"></button>' }).join('') + '</div>' +
          '<h2>Color de acento (códigos y botones)</h2><div class="swatches" data-kind="accent">' + ACCENT_SWATCHES.map(function (c) { return '<button type="button" class="swatch' + (d.colors.accent === c ? ' is-on' : '') + '" data-color="' + c + '" style="background:' + c + '" aria-label="Acento ' + c + '"></button>' }).join('') + '</div>' : '') +
        '<h2>Imagen de fondo</h2>' + cards(bgOptions, d.backgroundMode, 'g3') +
        (d.backgroundMode === 'url' ? '<div class="field"><label for="bgurl">Dirección de la imagen</label><input id="bgurl" data-osk="url" maxlength="500" value="' + esc(d.backgroundUrl || '') + '" placeholder="https://…/salon.jpg"></div>' : '') +
        (d.backgroundMode !== 'none' ? '<h2>Oscurecer la imagen</h2><div class="stepper"><button class="btn btn-ghost" type="button" id="dim-less" aria-label="Menos">−</button><output>' + d.backgroundDim + '%</output><button class="btn btn-ghost" type="button" id="dim-more" aria-label="Más">+</button></div>' : '') +
        nav(!state.menu, true, state.menu ? 'Guardar' : 'Siguiente →'),
        '.card.is-on'
      )
      bindNav()
      on('.grid.g4 [data-value]', function (el) {
        var t = el.getAttribute('data-value')
        d.theme = t
        if (t === 'custom' && d.colors && THEMES[0].colors.bg === d.colors.bg && !d.customTouched) d.colors = { bg: '#10151f', panel: '#18202d', text: '#f5f3ee', accent: '#38bdf8' }
        stepLook()
      })
      on('.grid.g3 [data-value]', function (el) {
        var mode = el.getAttribute('data-value')
        if (mode === 'upload' && !d.hasUpload) return
        d.backgroundMode = mode; stepLook()
      })
      on('.swatch', function (el) {
        var kind = el.parentNode.getAttribute('data-kind')
        var c = el.getAttribute('data-color')
        d.customTouched = true
        d.colors = Object.assign({}, d.colors)
        d.colors[kind] = c
        if (kind === 'bg') { var light = isLight(c); d.colors.text = light ? '#161512' : '#f5f3ee'; d.colors.panel = mix(c, light ? '#000000' : '#ffffff', 0.06) }
        stepLook()
        window.ElvisTvKit.focus(document.querySelector('[data-kind="' + kind + '"] [data-color="' + c + '"]'))
      })
      if ($('#dim-less')) {
        $('#dim-less').addEventListener('click', function () { d.backgroundDim = Math.max(0, d.backgroundDim - 10); stepLook(); window.ElvisTvKit.focus($('#dim-less')) })
        $('#dim-more').addEventListener('click', function () { d.backgroundDim = Math.min(90, d.backgroundDim + 10); stepLook(); window.ElvisTvKit.focus($('#dim-more')) })
      }
      if ($('#bgurl')) $('#bgurl').addEventListener('input', function (e) { d.backgroundUrl = e.target.value })
      $('#next').addEventListener('click', function () {
        if (d.backgroundMode === 'url' && !/^https:\/\/\S+$/i.test(d.backgroundUrl || '')) { showError(new Error('La dirección de la imagen tiene que empezar con https://')); return }
        saveDevice({ theme: d.theme, colors: d.colors, backgroundMode: d.backgroundMode, backgroundUrl: d.backgroundUrl, backgroundDim: d.backgroundDim }).then(nextStep, showError)
      })
    })
  }

  function stepName() {
    ensureDevice(function () {
      var d = state.device
      paint(
        '<h1>Nombre y bordes</h1>' +
        '<div class="field"><label for="name">Nombre de esta pantalla</label><input id="name" maxlength="60" value="' + esc(d.name) + '" placeholder="TV sala de espera"><span class="small">Así la ves en el panel.</span></div>' +
        '<h2>Si el TV corta los bordes, agrandá el margen hasta que se vea todo el recuadro amarillo</h2>' +
        '<div class="stepper"><button class="btn btn-ghost" type="button" id="os-less" aria-label="Menos margen">−</button><output>' + d.overscan + '%</output><button class="btn btn-ghost" type="button" id="os-more" aria-label="Más margen">+</button></div>' +
        nav(!state.menu, true, state.menu ? 'Guardar' : 'Siguiente →'),
        '#name'
      )
      showSafe(d.overscan)
      bindNav()
      $('#name').addEventListener('input', function (e) { d.name = e.target.value })
      $('#os-less').addEventListener('click', function () { d.overscan = Math.max(0, d.overscan - 1); stepName(); window.ElvisTvKit.focus($('#os-less')) })
      $('#os-more').addEventListener('click', function () { d.overscan = Math.min(6, d.overscan + 1); stepName(); window.ElvisTvKit.focus($('#os-more')) })
      $('#next').addEventListener('click', function () { hideSafe(); saveDevice({ name: d.name, overscan: d.overscan }).then(nextStep, showError) })
      if ($('#back')) $('#back').addEventListener('click', hideSafe)
    })
  }

  function showSafe(pct) {
    hideSafe()
    var el = document.createElement('div')
    el.className = 'safe'
    el.id = 'safe'
    el.style.inset = pct + '%'
    el.style.top = el.style.bottom = pct + '%'
    el.style.left = el.style.right = pct + '%'
    document.body.appendChild(el)
  }
  function hideSafe() { var el = document.getElementById('safe'); if (el) el.parentNode.removeChild(el) }

  var EVERY = [1, 3, 6, 12, 24]
  function hhmmShift(v, delta) {
    var m = /^(\d\d):(\d\d)$/.exec(v || '')
    var h = ((m ? Number(m[1]) : 4) + delta + 24) % 24
    return (h < 10 ? '0' : '') + h + ':' + (m ? m[2] : '00')
  }
  function policyText(p) {
    if (!p.auto) return 'Actualización manual: solo con el botón.'
    var every = p.everyHours === 1 ? 'cada hora' : p.everyHours === 24 ? 'una vez por día' : 'cada ' + p.everyHours + ' horas'
    return 'Busca ' + every + ' · instala ' + (p.when === 'ready' ? 'apenas está lista' : 'entre las ' + p.from + ' y las ' + p.to)
  }

  function stepUpdates() {
    var canInstall = IN_APP && A.canInstallApps ? A.canInstallApps() : false
    var d = state.device
    var p = (d && d.updates) || { auto: prefs.autoUpdates !== false, everyHours: 6, when: 'window', from: '04:00', to: '06:00' }
    var info = IN_APP && A.updateInfo ? JSON.parse(A.updateInfo() || '{}') : {}
    function savePolicy(next, focusId) {
      p = next
      prefs.autoUpdates = next.auto; save()
      if (A && A.setUpdatePolicy) A.setUpdatePolicy(JSON.stringify(next))
      var done = function () { stepUpdates(); if (focusId && $('#' + focusId)) window.ElvisTvKit.focus($('#' + focusId)) }
      if (d) saveDevice({ updates: next }).then(done, showError)
      else { state.device = state.device || null; done() }
    }
    paint(
      '<h1>Actualizaciones y configuración automática</h1>' +
      '<div class="list">' +
      '<button class="row' + (p.auto ? ' is-on' : '') + '" id="auto" type="button"><span>Actualizar sola<small>' + esc(policyText(p)) + '</small></span><span class="toggle"><i></i></span></button>' +
      (p.auto ?
        '<div class="row"><span>Buscar versiones nuevas</span><span class="stepper"><button class="btn btn-ghost" type="button" id="every-less" aria-label="Más seguido">−</button><output>' + (p.everyHours === 24 ? '1 día' : p.everyHours + ' h') + '</output><button class="btn btn-ghost" type="button" id="every-more" aria-label="Menos seguido">+</button></span></div>' +
        '<button class="row' + (p.when === 'window' ? ' is-on' : '') + '" id="when" type="button"><span>Instalar solo en un horario<small>' + (p.when === 'window' ? 'No interrumpe la pantalla mientras se atiende.' : 'Ahora: apenas está lista.') + '</small></span><span class="toggle"><i></i></span></button>' +
        (p.when === 'window' ?
          '<div class="row"><span>Desde las</span><span class="stepper"><button class="btn btn-ghost" type="button" id="from-less" aria-label="Más temprano">−</button><output>' + esc(p.from) + '</output><button class="btn btn-ghost" type="button" id="from-more" aria-label="Más tarde">+</button></span></div>' +
          '<div class="row"><span>Hasta las</span><span class="stepper"><button class="btn btn-ghost" type="button" id="to-less" aria-label="Más temprano">−</button><output>' + esc(p.to) + '</output><button class="btn btn-ghost" type="button" id="to-more" aria-label="Más tarde">+</button></span></div>' : '')
        : '') +
      '<button class="row' + (d && d.followAuto ? ' is-on' : '') + '" id="follow" type="button"><span>Tomar la configuración automática<small>Si el sistema publica una configuración nueva (tema, orientación, fondo…), esta pantalla la aplica sola.</small></span><span class="toggle"><i></i></span></button>' +
      '</div>' +
      '<p class="small">También se cambia desde el panel (Pantallas de TV). Vale para la pantalla y para la app.</p>' +
      '<div class="field"><label for="prov">Punto de configuración (opcional)</label><input id="prov" data-osk="url" maxlength="300" value="' + esc(prefs.provisioningUrl || '') + '" placeholder="' + esc(APP.provisioningUrl || 'https://…/elvis-tv.json  (se define más adelante)') + '">' +
      '<span class="small">Dirección de un archivo con la configuración y las versiones nuevas. Si lo dejás vacío se usa el que indica el sistema.</span></div>' +
      (IN_APP && !canInstall ? '<div class="btns"><button class="btn btn-ghost" id="perm" type="button">Permitir instalar actualizaciones</button></div><p class="small">Android pide autorizar una vez que esta app instale sus actualizaciones.</p>' : '') +
      (IN_APP ? '<div class="btns"><button class="btn btn-ghost" id="check" type="button">Buscar actualización ahora</button>' +
        (info.pendingCode ? '<button class="btn" id="install-now" type="button">Instalar versión ' + esc(info.pendingName || '') + ' ahora</button>' : '') +
        '</div><div id="upd-msg"></div>' : '<p class="small">En el navegador la pantalla se recarga con la versión nueva según este horario.</p>') +
      nav(!state.menu, true, state.menu ? 'Guardar' : 'Siguiente →')
    )
    bindNav()
    function copy() { var n = {}; for (var k in p) n[k] = p[k]; return n }
    function shift(key, delta) { var n = copy(); n[key] = key === 'everyHours' ? EVERY[Math.max(0, Math.min(EVERY.length - 1, (EVERY.indexOf(p.everyHours) < 0 ? 2 : EVERY.indexOf(p.everyHours)) + delta))] : hhmmShift(p[key], delta); return n }
    $('#auto').addEventListener('click', function () { var n = copy(); n.auto = !p.auto; savePolicy(n, 'auto') })
    if ($('#every-less')) {
      $('#every-less').addEventListener('click', function () { savePolicy(shift('everyHours', -1), 'every-less') })
      $('#every-more').addEventListener('click', function () { savePolicy(shift('everyHours', 1), 'every-more') })
      $('#when').addEventListener('click', function () { var n = copy(); n.when = p.when === 'window' ? 'ready' : 'window'; savePolicy(n, 'when') })
    }
    if ($('#from-less')) {
      $('#from-less').addEventListener('click', function () { savePolicy(shift('from', -1), 'from-less') })
      $('#from-more').addEventListener('click', function () { savePolicy(shift('from', 1), 'from-more') })
      $('#to-less').addEventListener('click', function () { savePolicy(shift('to', -1), 'to-less') })
      $('#to-more').addEventListener('click', function () { savePolicy(shift('to', 1), 'to-more') })
    }
    $('#follow').addEventListener('click', function () {
      if (!state.device) return
      saveDevice({ followAuto: !state.device.followAuto }).then(function () { stepUpdates(); window.ElvisTvKit.focus($('#follow')) }, showError)
    })
    $('#prov').addEventListener('change', function (e) { prefs.provisioningUrl = cleanServer(e.target.value); save() })
    if ($('#perm')) $('#perm').addEventListener('click', function () { A.openInstallPermission() })
    window.ElvisTvSetup.onUpdateStatus = function (text) { if ($('#upd-msg')) $('#upd-msg').innerHTML = '<div class="status">' + esc(text) + '</div>' }
    if ($('#check')) $('#check').addEventListener('click', function () {
      $('#upd-msg').innerHTML = '<div class="status"><span class="spin"></span>Buscando…</div>'
      A.checkUpdates(prefs.provisioningUrl || '')
    })
    if ($('#install-now')) $('#install-now').addEventListener('click', function () { A.installPendingNow() })
    $('#next').addEventListener('click', function () {
      prefs.provisioningUrl = cleanServer($('#prov').value); save()
      if (A && A.setUpdatePrefs) A.setUpdatePrefs(JSON.stringify({ autoUpdates: p.auto, manifestUrl: prefs.provisioningUrl || '' }))
      if (A && A.setUpdatePolicy) A.setUpdatePolicy(JSON.stringify(p))
      nextStep()
    })
  }

  function stepDone() {
    paint(
      '<h1>¡Listo!</h1>' +
      '<p class="lead">La pantalla queda conectada. Si se corta la luz o la red, vuelve sola. Para cambiar algo: mantené apretado OK o tocá la tecla Menú del control.</p>' +
      '<div class="btns"><button class="btn btn-ghost" id="back" type="button">← Volver</button><button class="btn" id="open" type="button" autofocus>Abrir la pantalla</button></div>'
    )
    bindNav()
    $('#open').addEventListener('click', openDisplay)
  }

  function openDisplay() {
    prefs.setupDone = true
    save()
    var url = prefs.server + '/tv?k=' + encodeURIComponent(prefs.token) + '&o=' + encodeURIComponent(prefs.orientation || 'landscape') + (IN_APP ? '&app=' + encodeURIComponent(APP.versionName || '') : '')
    if (A && A.openDisplay) A.openDisplay(url)
    else location.href = url
  }

  function showError(e) {
    var box = document.getElementById('err')
    if (!box) { box = document.createElement('p'); box.id = 'err'; box.className = 'err'; document.getElementById('app').appendChild(box) }
    box.textContent = e && e.message ? e.message : 'No se pudo guardar.'
  }

  // ---------------------------------------------------------------- menú (TV ya configurado)

  function showMenu() {
    state.menu = true
    state.step = 'menu'
    var items = [
      ['orientation', 'Orientación', 'Horizontal o vertical'],
      ['view', 'Qué muestra', 'Pantalla de turnos o tótem'],
      ['look', 'Apariencia', 'Tema claro, oscuro, amarillo o personalizado, e imagen de fondo'],
      ['name', 'Nombre y bordes', 'Nombre en el panel y margen para TV que recortan'],
      ['updates', 'Actualizaciones', 'App y configuración automática'],
      ['connect', 'Conexión', 'Cambiar de sistema o red'],
      ['unpair', 'Volver a vincular', 'Pide un código nuevo']
    ]
    paint(
      '<h1>Configuración de la pantalla</h1>' +
      '<p class="small">' + esc((state.device && state.device.name) || '') + ' · ' + esc(prefs.serverName || prefs.server || '') + '</p>' +
      '<div class="list">' + items.map(function (it) { return '<button class="row" type="button" data-go="' + it[0] + '"><span>' + it[1] + '<small>' + it[2] + '</small></span><span>→</span></button>' }).join('') + '</div>' +
      '<div class="btns">' + (IN_APP ? '<button class="btn btn-ghost" id="wifi" type="button">Wi-Fi o red</button>' : '') + '<button class="btn" id="open" type="button" autofocus>Volver a la pantalla</button></div>'
    )
    on('[data-go]', function (el) {
      var target = el.getAttribute('data-go')
      if (target === 'unpair') { prefs.token = ''; save(); state.device = null; state.step = 'pair'; return stepPair() }
      if (target === 'connect') { state.menu = false; return go('connect') }
      state.step = target
      render()
    })
    if ($('#wifi')) $('#wifi').addEventListener('click', function () { A.openWifiSettings() })
    $('#open').addEventListener('click', openDisplay)
  }

  // ---------------------------------------------------------------- colores

  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
  function isLight(hex) {
    var c = rgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) })
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.4
  }
  function mix(a, b, t) {
    var x = rgb(a); var y = rgb(b)
    return '#' + x.map(function (v, i) { return Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0') }).join('')
  }

  // ---------------------------------------------------------------- inicio

  window.ElvisTvSetup = {
    onScanResult: function () {}, onScanDone: function () {}, onUpdateStatus: function () {},
    /** La app llama esto con la tecla Atrás. */
    back: function () { if (state.step === 'menu' && prefs.token) openDisplay(); else prevStep() }
  }

  window.ElvisTvKit.install(window, {
    oskParent: document.getElementById('frame'),
    onBack: function () { window.ElvisTvSetup.back() },
    onMenu: function () { if (prefs.token) { state.device = null; ensureDevice(showMenu) } }
  })

  document.getElementById('version').textContent = APP.versionName ? 'App ' + APP.versionName : ''
  layout()
  var hash = location.hash.replace('#', '')
  if (hash === 'menu' && prefs.token && prefs.server) ensureDevice(showMenu)
  else if (prefs.token && prefs.server && prefs.setupDone && hash !== 'setup') openDisplay()
  else render()
  setInterval(renderNet, 10000)
})()
