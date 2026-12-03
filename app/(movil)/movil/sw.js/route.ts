// Service worker de la app del celular. Cada compilación cambia BUILD: el navegador nota que el archivo
// cambió, descarga la versión nueva y la instala sola (sin tienda de apps). Los datos guardados en el
// teléfono (IndexedDB) no se tocan: solo se renueva la copia de la app.
export const dynamic = 'force-dynamic'

const BUILD = process.env.ELVIS_APP_BUILD || 'dev'

const SCRIPT = `
const BUILD = ${JSON.stringify(BUILD)}
const SHELL = 'elvis-movil-shell-' + BUILD
const START = '/movil'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL)
      .then((cache) => cache.addAll([START, '/movil/manifest.webmanifest', '/movil-icons/icon-192.png', '/movil-icons/icon-512.png']))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('elvis-movil-shell-') && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'version') event.source && event.source.postMessage({ type: 'version', build: BUILD })
  // La primera vez la página se cargó antes de que existiera el service worker: guarda lo que ya usó.
  if (event.data && event.data.type === 'cache' && Array.isArray(event.data.urls)) {
    const urls = event.data.urls.filter((u) => { try { const x = new URL(u); return x.origin === self.location.origin && x.pathname.startsWith('/_next/static/') } catch { return false } })
    event.waitUntil(caches.open(SHELL).then((cache) => Promise.all(urls.map((u) => cache.match(u).then((hit) => hit || cache.add(u).catch(() => null))))))
  }
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  // Los datos van siempre a la red: la app los guarda ella misma en el teléfono.
  if (url.pathname.startsWith('/api/')) return

  // Pantallas de la app: red primero (para tomar la versión nueva) y, sin conexión, la copia guardada.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(START, copy)) }
          return res
        })
        .catch(() => caches.match(START).then((r) => r || new Response('Sin conexión', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } })))
    )
    return
  }

  // Archivos de la app (JS, CSS, fuentes, íconos): copia guardada primero. Se guardan junto a la versión
  // de la app, así al actualizarse se borran los viejos.
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/movil-icons/') || url.pathname === '/movil/manifest.webmanifest') {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)) }
        return res
      }))
    )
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
