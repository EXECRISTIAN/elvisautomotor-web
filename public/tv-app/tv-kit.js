/* eslint-disable @typescript-eslint/no-this-alias -- ES5 a propósito: corre en navegadores viejos de TV */
/*
 * Elvis TV kit: control remoto, teclado, mouse y teclado en pantalla para Smart TV.
 * JavaScript simple (sin compilar) para que funcione en navegadores de TV viejos y dentro de la
 * app de Android TV. Lo usan el asistente de configuración (/tv-app/) y la página /tv.
 *
 *   ElvisTvKit.install(window, { onMenu, onBack, autoSound })
 *   ElvisTvKit.openKeyboard(input)   // también se abre con OK sobre un campo de texto
 */
(function () {
  'use strict'

  var FOCUSABLE = 'button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),[data-nav]'
  var LONG_PRESS_MS = 1200

  var CSS = [
    '.etv-mouse-off,.etv-mouse-off *{cursor:none!important}',
    '.etv-mouse-on .tvb,.etv-mouse-on .tvb *{cursor:auto!important}',
    ':focus{outline:none}',
    '.etv-focus{outline:4px solid var(--etv-ring,#fff459)!important;outline-offset:4px!important;box-shadow:0 0 0 8px rgba(0,0,0,.35)!important;position:relative;z-index:2}',
    '.etv-osk{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;padding:18px 3vw 26px;background:rgba(10,10,10,.97);border-top:2px solid var(--etv-ring,#fff459);font-family:inherit;color:#f5f3ee;box-shadow:0 -20px 60px rgba(0,0,0,.5)}',
    '.etv-osk-head{display:flex;align-items:center;gap:16px;margin:0 auto 14px;max-width:1200px}',
    '.etv-osk-label{font-size:18px;color:#a29d93;white-space:nowrap}',
    '.etv-osk-value{flex:1;min-height:56px;display:flex;align-items:center;padding:0 18px;border:2px solid #3a3a3a;border-radius:8px;background:#000;font-size:28px;font-weight:600;letter-spacing:.02em;overflow:hidden;white-space:nowrap}',
    '.etv-osk-value:after{content:"";display:inline-block;width:3px;height:32px;margin-left:2px;background:var(--etv-ring,#fff459);animation:etv-blink 1s steps(1) infinite}',
    '@keyframes etv-blink{50%{opacity:0}}',
    '.etv-osk-rows{display:flex;flex-direction:column;gap:8px;max-width:1200px;margin:0 auto}',
    '.etv-osk-row{display:flex;gap:8px;justify-content:center}',
    '.etv-osk-key{flex:1 1 0;max-width:96px;min-height:62px;border:1px solid #333;border-radius:8px;background:#1c1c1c;color:#f5f3ee;font:inherit;font-size:24px;font-weight:600;cursor:pointer}',
    '.etv-osk-key.is-wide{max-width:220px;flex-grow:2;font-size:18px}',
    '.etv-osk-key.is-space{max-width:480px;flex-grow:6;font-size:18px;color:#a29d93}',
    '.etv-osk-key.is-ok{background:var(--etv-ring,#fff459);color:#111;border-color:transparent}',
    '.etv-osk-key.is-on{background:#3a3a3a}',
    '.etv-osk-key.etv-focus{outline-offset:1px!important;background:#2e2e2e}',
    '.etv-osk-key.is-ok.etv-focus{background:var(--etv-ring,#fff459)}',
    '.etv-osk-hint{margin:12px auto 0;max-width:1200px;text-align:center;font-size:15px;color:#8d887f}'
  ].join('\n')

  var LAYOUTS = {
    text: [
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
      ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
      ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ñ'],
      ['{shift}', 'z', 'x', 'c', 'v', 'b', 'n', 'm', '.', '{del}'],
      ['{accents}', '-', '{space}', ',', '{ok}']
    ],
    accents: [
      ['á', 'é', 'í', 'ó', 'ú', 'ü', '¿', '?', '¡', '!'],
      ['@', '#', '(', ')', '/', ':', ';', '"', "'", '&'],
      ['{abc}', '-', '{space}', ',', '{del}', '{ok}']
    ],
    url: [
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
      ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
      ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ':'],
      ['z', 'x', 'c', 'v', 'b', 'n', 'm', '.', '/', '{del}'],
      ['https://', 'http://', '-', '_', '.com', '.ar', '{ok}']
    ],
    numeric: [
      ['1', '2', '3'],
      ['4', '5', '6'],
      ['7', '8', '9'],
      ['.', '0', '{del}'],
      ['{ok}']
    ]
  }

  var LABELS = { '{shift}': 'Mayús', '{del}': 'Borrar', '{space}': 'Espacio', '{ok}': 'Listo', '{accents}': 'á ¿ @', '{abc}': 'abc' }

  function visible(el) {
    if (!el.getClientRects().length) return false
    var style = el.ownerDocument.defaultView.getComputedStyle(el)
    return style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.05
  }

  function focusables(root) {
    var all = Array.prototype.slice.call(root.querySelectorAll(FOCUSABLE))
    return all.filter(visible)
  }

  function center(rect) {
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  }

  /** Elige el elemento más cercano en la dirección de la flecha. */
  function nearest(current, candidates, dir) {
    var from = current.getBoundingClientRect()
    var c0 = center(from)
    var best = null
    var bestScore = Infinity
    candidates.forEach(function (el) {
      if (el === current) return
      var r = el.getBoundingClientRect()
      var c = center(r)
      var dx = c.x - c0.x
      var dy = c.y - c0.y
      var main, cross, overlap
      if (dir === 'right') { if (r.left < from.right - 4 && dx <= 4) return; main = Math.max(0, r.left - from.right); cross = Math.abs(dy); overlap = r.bottom > from.top && r.top < from.bottom }
      if (dir === 'left') { if (r.right > from.left + 4 && dx >= -4) return; main = Math.max(0, from.left - r.right); cross = Math.abs(dy); overlap = r.bottom > from.top && r.top < from.bottom }
      if (dir === 'down') { if (r.top < from.bottom - 4 && dy <= 4) return; main = Math.max(0, r.top - from.bottom); cross = Math.abs(dx); overlap = r.right > from.left && r.left < from.right }
      if (dir === 'up') { if (r.bottom > from.top + 4 && dy >= -4) return; main = Math.max(0, from.top - r.bottom); cross = Math.abs(dx); overlap = r.right > from.left && r.left < from.right }
      var score = main + cross * (overlap ? 0.5 : 2.5) + (overlap ? 0 : 60)
      if (score < bestScore) { bestScore = score; best = el }
    })
    return best
  }

  function Kit(win, opts) {
    this.win = win
    this.doc = win.document
    this.opts = opts || {}
    this.osk = null
    this.pressStart = 0
    this.longTimer = null
  }

  Kit.prototype.setFocus = function (el) {
    if (!el) return
    var prev = this.doc.querySelector('.etv-focus')
    if (prev) prev.classList.remove('etv-focus')
    el.classList.add('etv-focus')
    try { el.focus({ preventScroll: false }) } catch (e) { el.focus() }
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  Kit.prototype.scope = function () {
    if (this.osk) return this.osk.el
    var modal = this.doc.querySelector('[data-nav-scope]')
    return modal || this.doc.body
  }

  Kit.prototype.current = function (list) {
    var active = this.doc.activeElement
    if (active && active !== this.doc.body && list.indexOf(active) >= 0) return active
    var marked = this.doc.querySelector('.etv-focus')
    return marked && list.indexOf(marked) >= 0 ? marked : null
  }

  Kit.prototype.move = function (dir) {
    var list = focusables(this.scope())
    if (!list.length) return false
    var cur = this.current(list)
    if (!cur) { this.setFocus(this.scope().querySelector('[autofocus]') || list[0]); return true }
    var next = nearest(cur, list, dir)
    if (next) this.setFocus(next)
    return true
  }

  Kit.prototype.isTextInput = function (el) {
    if (!el || el.readOnly) return false
    if (el.tagName === 'TEXTAREA') return true
    return el.tagName === 'INPUT' && /^(text|search|url|email|tel|number|password|)$/i.test(el.type || '')
  }

  Kit.prototype.onKey = function (e) {
    var key = e.key
    var active = this.doc.activeElement
    if (this.osk) return this.oskKey(e)
    if (key === 'ContextMenu' || key === 'F1' || key === 'Menu' || key === 'MediaTopMenu' || (key === 'm' && e.altKey)) {
      e.preventDefault(); if (this.opts.onMenu) this.opts.onMenu(); return
    }
    if (key === 'Escape' || key === 'GoBack' || key === 'BrowserBack') {
      if (this.opts.onBack) { e.preventDefault(); this.opts.onBack() }
      return
    }
    // Las flechas mueven el foco, salvo dentro de un campo de texto mientras se escribe.
    var typing = this.isTextInput(active) && (key === 'ArrowLeft' || key === 'ArrowRight') && active.value
    var dirs = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
    if (dirs[key] && !typing) {
      if (active && active.tagName === 'SELECT' && (key === 'ArrowUp' || key === 'ArrowDown')) return
      e.preventDefault(); this.move(dirs[key]); return
    }
    if (key === 'Enter' || key === ' ' && active && active.hasAttribute && active.hasAttribute('data-nav')) {
      if (this.isTextInput(active) && key === 'Enter' && !e.repeat) {
        e.preventDefault(); this.openKeyboard(active); return
      }
      if (active && active.hasAttribute && active.hasAttribute('data-nav') && active.tagName !== 'BUTTON' && active.tagName !== 'A') {
        e.preventDefault(); active.click(); return
      }
    }
  }

  // ---------------------------------------------------------------- teclado en pantalla

  Kit.prototype.openKeyboard = function (input) {
    if (!input || this.osk) return
    var mode = input.getAttribute('data-osk') || input.getAttribute('inputmode') || (input.type === 'url' ? 'url' : input.type === 'number' || input.type === 'tel' ? 'numeric' : 'text')
    if (mode === 'decimal' || mode === 'tel') mode = 'numeric'
    if (!LAYOUTS[mode]) mode = 'text'
    var doc = this.doc
    var el = doc.createElement('div')
    el.className = 'etv-osk'
    el.setAttribute('role', 'dialog')
    el.setAttribute('aria-label', 'Teclado en pantalla')
    var label = input.getAttribute('aria-label') || (input.labels && input.labels[0] && input.labels[0].textContent) || input.placeholder || ''
    el.innerHTML = '<div class="etv-osk-head"><span class="etv-osk-label"></span><div class="etv-osk-value"></div></div><div class="etv-osk-rows"></div>' +
      '<p class="etv-osk-hint">Flechas para moverte · OK para escribir · Atrás para cerrar · También podés usar un teclado o un mouse</p>'
    el.querySelector('.etv-osk-label').textContent = label.trim()
    // Dentro del marco girado (asistente en vertical) el teclado gira con él: "fixed" se ubica respecto del marco.
    ;(this.opts.oskParent || doc.body).appendChild(el)
    this.osk = { el: el, input: input, mode: mode, layout: mode, shift: false, before: input.value }
    this.renderKeys()
  }

  Kit.prototype.renderKeys = function () {
    var self = this
    var osk = this.osk
    var rows = osk.el.querySelector('.etv-osk-rows')
    rows.innerHTML = ''
    LAYOUTS[osk.layout].forEach(function (row) {
      var r = self.doc.createElement('div')
      r.className = 'etv-osk-row'
      row.forEach(function (k) {
        var b = self.doc.createElement('button')
        b.type = 'button'
        b.className = 'etv-osk-key'
        if (k === '{space}') b.className += ' is-space'
        else if (k === '{ok}') b.className += ' is-ok is-wide'
        else if (k.length > 2 || k.charAt(0) === '{') b.className += ' is-wide'
        if (k === '{shift}' && osk.shift) b.className += ' is-on'
        var text = LABELS[k] || (osk.shift && k.length === 1 ? k.toUpperCase() : k)
        b.textContent = text
        b.setAttribute('data-key', k)
        b.addEventListener('mousedown', function (ev) { ev.preventDefault() })
        b.addEventListener('click', function () { self.press(k) })
        r.appendChild(b)
      })
      rows.appendChild(r)
    })
    this.showValue()
    var ok = rows.querySelector('[data-key="{ok}"]')
    var first = rows.querySelector('[data-key="q"]') || rows.querySelector('[data-key="1"]') || rows.querySelector('button')
    this.setFocus(osk.layout === 'numeric' ? rows.querySelector('[data-key="5"]') : first || ok)
  }

  Kit.prototype.showValue = function () {
    var osk = this.osk
    var v = osk.input.type === 'password' ? osk.input.value.replace(/./g, '•') : osk.input.value
    osk.el.querySelector('.etv-osk-value').textContent = v
  }

  Kit.prototype.setValue = function (value) {
    var input = this.osk.input
    var max = input.maxLength > 0 ? input.maxLength : 500
    var setter = Object.getOwnPropertyDescriptor(this.win.HTMLInputElement.prototype, 'value')
    if (input.tagName === 'TEXTAREA') setter = Object.getOwnPropertyDescriptor(this.win.HTMLTextAreaElement.prototype, 'value')
    setter.set.call(input, value.slice(0, max)) // compatible con React
    input.dispatchEvent(new this.win.Event('input', { bubbles: true }))
    this.showValue()
  }

  Kit.prototype.press = function (k) {
    var osk = this.osk
    if (!osk) return
    var value = osk.input.value
    if (k === '{ok}') return this.closeKeyboard(true)
    if (k === '{del}') return this.setValue(value.slice(0, -1))
    if (k === '{space}') return this.setValue(value + ' ')
    if (k === '{shift}') { osk.shift = !osk.shift; var f = this.doc.activeElement && this.doc.activeElement.getAttribute('data-key'); this.renderKeys(); this.refocus(f); return }
    if (k === '{accents}') { osk.layout = 'accents'; this.renderKeys(); return }
    if (k === '{abc}') { osk.layout = osk.mode; this.renderKeys(); return }
    var ch = osk.shift && k.length === 1 ? k.toUpperCase() : k
    this.setValue(value + ch)
    if (osk.shift && k.length === 1) { osk.shift = false; var cur = this.doc.activeElement && this.doc.activeElement.getAttribute('data-key'); this.renderKeys(); this.refocus(cur) }
  }

  Kit.prototype.refocus = function (key) {
    if (!key) return
    var el = this.osk.el.querySelector('[data-key="' + key + '"]')
    if (el) this.setFocus(el)
  }

  Kit.prototype.closeKeyboard = function (accept) {
    var osk = this.osk
    if (!osk) return
    if (!accept) this.setValue(osk.before)
    osk.el.parentNode.removeChild(osk.el)
    this.osk = null
    this.setFocus(osk.input)
    if (accept) osk.input.dispatchEvent(new this.win.Event('change', { bubbles: true }))
    if (accept && this.opts.onKeyboardDone) this.opts.onKeyboardDone(osk.input)
  }

  Kit.prototype.oskKey = function (e) {
    var key = e.key
    var dirs = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
    if (dirs[key]) { e.preventDefault(); this.move(dirs[key]); return }
    if (key === 'Escape' || key === 'GoBack' || key === 'BrowserBack') { e.preventDefault(); this.closeKeyboard(false); return }
    if (key === 'Enter') {
      var active = this.doc.activeElement
      if (active && active.getAttribute && active.getAttribute('data-key')) { e.preventDefault(); this.press(active.getAttribute('data-key')); return }
      e.preventDefault(); this.closeKeyboard(true); return
    }
    // Un teclado físico también escribe con el teclado en pantalla abierto.
    if (key === 'Backspace') { e.preventDefault(); this.press('{del}'); return }
    if (key && key.length === 1 && !e.ctrlKey && !e.metaKey) { e.preventDefault(); this.setValue(this.osk.input.value + key) }
  }

  // ---------------------------------------------------------------- instalación

  Kit.prototype.install = function () {
    var self = this
    var doc = this.doc
    if (doc.documentElement.hasAttribute('data-etv')) return this
    doc.documentElement.setAttribute('data-etv', '1')
    var style = doc.createElement('style')
    style.textContent = CSS
    doc.head.appendChild(style)
    doc.documentElement.classList.add('etv-mouse-off')

    doc.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === 'NumpadEnter') && !e.repeat) {
        self.pressStart = Date.now()
        clearTimeout(self.longTimer)
        // Mantener OK apretado abre el menú de configuración del TV.
        self.longTimer = setTimeout(function () { if (self.opts.onMenu && !self.osk) self.opts.onMenu() }, LONG_PRESS_MS)
      }
      self.onKey(e)
    }, true)
    doc.addEventListener('keyup', function (e) {
      if (e.key === 'Enter' || e.key === 'NumpadEnter') clearTimeout(self.longTimer)
    }, true)
    // Mouse: aparece el puntero al moverlo y se esconde solo.
    var hide = null
    doc.addEventListener('mousemove', function () {
      doc.documentElement.classList.remove('etv-mouse-off')
      doc.documentElement.classList.add('etv-mouse-on')
      clearTimeout(hide)
      hide = setTimeout(function () {
        doc.documentElement.classList.add('etv-mouse-off')
        doc.documentElement.classList.remove('etv-mouse-on')
      }, 4000)
    })
    // Clic (o toque) en un campo de texto: abre el teclado en pantalla si no hay teclado físico.
    doc.addEventListener('click', function (e) {
      var t = e.target
      if (self.isTextInput(t) && !self.osk && self.opts.keyboardOnClick !== false) self.openKeyboard(t)
    })
    doc.addEventListener('focusin', function (e) {
      var prev = doc.querySelector('.etv-focus')
      if (prev && prev !== e.target) prev.classList.remove('etv-focus')
      if (e.target && e.target.classList && e.target !== doc.body) e.target.classList.add('etv-focus')
    })
    if (this.opts.autoSound) {
      var tries = 0
      var t = setInterval(function () {
        var b = doc.querySelector('.tvb-sound')
        tries += 1
        if (b) { b.click(); clearInterval(t) } else if (tries > 20) clearInterval(t)
      }, 500)
    }
    // Foco inicial.
    setTimeout(function () {
      if (doc.activeElement && doc.activeElement !== doc.body) return
      var list = focusables(doc.body)
      var start = doc.querySelector('[autofocus]') || list[0]
      if (start) self.setFocus(start)
    }, 300)
    return this
  }

  var kits = []
  window.ElvisTvKit = {
    install: function (win, opts) {
      var kit = new Kit(win || window, opts)
      kit.install()
      kits.push(kit)
      return kit
    },
    openKeyboard: function (input) {
      var kit = kits.filter(function (k) { return k.doc === input.ownerDocument })[0]
      if (kit) kit.openKeyboard(input)
    },
    focus: function (el) {
      var kit = kits.filter(function (k) { return k.doc === el.ownerDocument })[0]
      if (kit) kit.setFocus(el)
    }
  }
})()
