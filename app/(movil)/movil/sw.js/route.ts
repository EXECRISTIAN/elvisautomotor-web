// Service worker de la app del celular.
//
// Guarda una copia completa de la versión instalada de la app y la sirve siempre (también sin internet).
// Las versiones nuevas no se aplican solas: la app le pide que descargue la nueva ("download") y que la
// instale ("apply") según lo configurado en Ajustes (automático o manual, cada cuánto y en qué horario).
// Los datos guardados en el teléfono (IndexedDB) no se tocan: solo cambia la copia de la app.
export const dynamic = 'force-dynamic'

const SCRIPT = `
const SW_VERSION = 2
const META = 'elvis-movil-meta'
const PREFIX = 'elvis-movil-v-'
const START = '/movil'
const EXTRA = ['/movil/manifest.webmanifest', '/movil-icons/icon-192.png', '/movil-icons/icon-512.png', '/movil-icons/apple-touch-icon.png']

async function readMeta(key) {
  const r = await (await caches.open(META)).match('/__' + key)
  return r ? (await r.json()).value : null
}
async function writeMeta(key, value) {
  const cache = await caches.open(META)
  if (value == null) return cache.delete('/__' + key)
  return cache.put('/__' + key, new Response(JSON.stringify({ value }), { headers: { 'content-type': 'application/json' } }))
}
const buildOf = (html) => (/name="elvis-build" content="([^"]+)"/.exec(html) || [])[1] || 'desconocida'

/** Descarga la versión publicada (pantalla + archivos) a su propia caché. Devuelve su número. */
async function downloadVersion() {
  const res = await fetch(START, { cache: 'no-store', credentials: 'same-origin' })
  if (!res.ok) throw new Error('respondió ' + res.status)
  const html = await res.clone().text()
  const build = buildOf(html)
  const cache = await caches.open(PREFIX + build)
  const assets = Array.from(new Set(html.match(/\\/_next\\/static\\/[^"'\\s\\\\)]+/g) || []))
  const all = await Promise.all(assets.concat(EXTRA).map((u) => cache.match(u).then((hit) => hit || cache.add(u).then(() => true, () => u))))
  const missing = all.filter((x) => typeof x === 'string' && x.startsWith('/_next/'))
  if (missing.length) throw new Error('faltaron ' + missing.length + ' archivos')
  await cache.put(START, res)
  return build
}

async function prune() {
  const keep = [await readMeta('current'), await readMeta('next')].filter(Boolean).map((b) => PREFIX + b)
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && !keep.includes(k)) await caches.delete(k)
  // Cachés de la primera versión de la app (antes de poder elegir cuándo actualizar).
  for (const k of await caches.keys()) if (k.startsWith('elvis-movil-shell-') || k === 'elvis-movil-assets') await caches.delete(k)
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    if (!(await readMeta('current'))) await writeMeta('current', await downloadVersion())
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(prune().then(() => self.clients.claim()))
})

async function handle(msg) {
  const current = await readMeta('current')
  if (msg.type === 'status') return { current, next: await readMeta('next'), sw: SW_VERSION }
  if (msg.type === 'download') {
    const build = await downloadVersion()
    if (build === current) { await writeMeta('next', null); await prune(); return { state: 'latest', current } }
    await writeMeta('next', build)
    return { state: 'ready', current, next: build }
  }
  if (msg.type === 'apply') {
    const next = await readMeta('next')
    if (!next) return { state: 'nothing', current }
    await writeMeta('current', next)
    await writeMeta('next', null)
    await prune()
    return { state: 'applied', current: next }
  }
  if (msg.type === 'cache' && Array.isArray(msg.urls) && current) {
    const cache = await caches.open(PREFIX + current)
    const urls = msg.urls.filter((u) => { try { const x = new URL(u); return x.origin === self.location.origin && x.pathname.startsWith('/_next/static/') } catch (e) { return false } })
    await Promise.all(urls.map((u) => cache.match(u).then((hit) => hit || cache.add(u).catch(() => null))))
    return { state: 'cached' }
  }
  return { error: 'mensaje desconocido' }
}

self.addEventListener('message', (event) => {
  const msg = event.data || {}
  const port = event.ports && event.ports[0]
  event.waitUntil(handle(msg).then(
    (r) => port && port.postMessage(r),
    (e) => port && port.postMessage({ error: String(e && e.message || e) })
  ))
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  // Los datos van siempre a la red: la app los guarda ella misma en el teléfono.
  if (url.pathname.startsWith('/api/')) return

  // La pantalla de la app: siempre la versión instalada.
  if (req.mode === 'navigate' && (url.pathname === START || url.pathname === START + '/')) {
    event.respondWith((async () => {
      const current = await readMeta('current')
      const hit = current && await (await caches.open(PREFIX + current)).match(START)
      if (hit) return hit
      try {
        const res = await fetch(req)
        if (res.ok) {
          const html = await res.clone().text()
          const build = buildOf(html)
          await (await caches.open(PREFIX + build)).put(START, res.clone())
          if (!current) await writeMeta('current', build)
        }
        return res
      } catch (e) {
        return new Response('Sin conexión. Abrí la app una vez con internet para guardarla en el teléfono.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } })
      }
    })())
    return
  }

  // Archivos de la app (JS, CSS, fuentes, íconos): la copia guardada; si falta, de la red y se guarda.
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/movil-icons/') || url.pathname === '/movil/manifest.webmanifest') {
    event.respondWith((async () => {
      const hit = await caches.match(req)
      if (hit) return hit
      const res = await fetch(req)
      const current = await readMeta('current')
      if (res.ok && current) { const copy = res.clone(); (await caches.open(PREFIX + current)).put(req, copy) }
      return res
    })())
  }
})
`

export function GET() {
  return new Response(SCRIPT, {
    headers: {
      'content-type': 'text/javascript; charset=utf-8',
      'cache-control': 'no-cache, no-store, must-revalidate',
      'service-worker-allowed': '/movil',
    },
  })
}
