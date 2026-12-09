// Arma los paquetes para usar el tótem en red (desde la raíz del repo, después de build.mjs):
//   node docs/elvis/totem-offline/red/armar.mjs
// - paquetes/tweakmark/ y elvis-totem-tweakmark.zip: para subir a Tweakmark (funciona sin internet una vez abierto).
// - paquetes/central/: programa para la PC del local (Linux o Windows) con el tótem adentro.
// - paquetes/nube/worker.js: el servicio en internet (Cloudflare "elvis-sync").
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
const red = path.dirname(new URL(import.meta.url).pathname)
const here = path.dirname(red)
const out = path.join(here, 'paquetes')
const html = fs.readFileSync(path.join(here, 'totem-offline.html'), 'utf8')
const put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s) }

await build({ entryPoints: [path.join(red, 'central.ts')], bundle: true, platform: 'node', format: 'esm', target: 'node18', outfile: path.join(out, 'central/elvis-central.mjs'), logLevel: 'warning' })
await build({ entryPoints: [path.join(red, 'nube-worker.ts')], bundle: true, platform: 'neutral', format: 'esm', outfile: path.join(out, 'nube/worker.js'), logLevel: 'warning' })

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="#0b0d12"/><text x="256" y="330" font-family="Arial,Helvetica,sans-serif" font-size="230" font-weight="700" text-anchor="middle" fill="#ffd400">AE</text></svg>`
const manifest = JSON.stringify({ name: 'Elvis Automotores · Tótem', short_name: 'Tótem Elvis', start_url: './', scope: './', display: 'fullscreen', background_color: '#0b0d12', theme_color: '#0b0d12', icons: [{ src: 'icono.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] }, null, 1)
// Guarda la página la primera vez que se abre; sin internet se abre igual desde lo guardado.
// Con internet trae la versión nueva (si tarda más de 4 s, usa la guardada).
const sw = `const C='elvis-totem-1',F=['./','./index.html','./manifest.webmanifest','./icono.svg']
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()})
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return
e.respondWith((async()=>{const c=await caches.open(C);try{const x=await fetch(r,{signal:AbortSignal.timeout(4000)});if(x.ok)c.put(r,x.clone());return x}catch{return(await c.match(r,{ignoreSearch:true}))||(r.mode==='navigate'&&await c.match('./index.html'))||Response.error()}})())})
`
const page = html.replace('<head>', '<head><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icono.svg"><meta name="theme-color" content="#0b0d12">')
const tm = path.join(out, 'tweakmark')
fs.rmSync(tm, { recursive: true, force: true })
put(path.join(tm, 'index.html'), page)
put(path.join(tm, 'sw.js'), sw)
put(path.join(tm, 'manifest.webmanifest'), manifest)
put(path.join(tm, 'icono.svg'), icon)
put(path.join(tm, '_headers'), '/sw.js\n  Cache-Control: no-cache\n/index.html\n  Cache-Control: no-cache\n')
const zip = path.join(out, 'elvis-totem-tweakmark.zip')
fs.rmSync(zip, { force: true })
execFileSync('zip', ['-qr9', zip, '.'], { cwd: tm })

const pub = path.join(out, 'central/publico')
fs.rmSync(pub, { recursive: true, force: true })
put(path.join(pub, 'index.html'), page)
put(path.join(pub, 'manifest.webmanifest'), manifest)
put(path.join(pub, 'icono.svg'), icon)
for (const f of ['instalar-linux.sh', 'iniciar-windows.bat', 'LEEME.txt']) if (fs.existsSync(path.join(red, f))) fs.copyFileSync(path.join(red, f), path.join(out, 'central', f))
const czip = path.join(out, 'elvis-central.zip')
fs.rmSync(czip, { force: true })
execFileSync('zip', ['-qr9', czip, 'central'], { cwd: out })
console.log('Listo:', path.relative(process.cwd(), zip), (fs.statSync(zip).size / 1024 | 0) + ' KB ·', path.relative(process.cwd(), czip), (fs.statSync(czip).size / 1024 | 0) + ' KB')
