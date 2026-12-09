// Arma totem-offline.html: el tótem, la pantalla de turnos y una recepción simple en un solo archivo.
// Uso (desde la raíz del repo): node docs/elvis/totem-offline/build.mjs
import { build, transform } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
const here = path.dirname(new URL(import.meta.url).pathname)
const root = path.resolve(here, '../../..')
const alias = {
  name: 'alias',
  setup(b) {
    b.onResolve({ filter: /^\.\/actions$/ }, (a) => a.importer.includes('features/totem') ? { path: path.join(here, 'actions-offline.ts') } : undefined)
    b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./' + a.path.slice(2), { resolveDir: root, kind: a.kind }))
  },
}
const r = await build({ entryPoints: [path.join(here, 'main.tsx')], bundle: true, minify: true, write: false, format: 'iife', jsx: 'automatic', plugins: [alias], define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning' })
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script')
// Todas las esquinas redondeadas se multiplican por --rk (estilo de botones y marcos elegido en Apariencia).
// 999px (punta redonda) y 50% (círculos) quedan como están.
const roundable = (c) => c.replace(/border-radius:([^;}]+)/g, (_, v) => 'border-radius:' + v.replace(/(^|[\s(])(\d*\.?\d+)(px|vh|em|rem)\b/g, (m, pre, n, u) => (Number(n) >= 100 || Number(n) === 0 ? m : `${pre}calc(${n}${u}*var(--rk,1))`)))
const css = roundable((await transform(fs.readFileSync(path.join(root, 'features/totem/totem.css'), 'utf8') + fs.readFileSync(path.join(here, 'offline.css'), 'utf8'), { loader: 'css', minify: true, logLevel: 'error' })).code)
const sounds = Object.fromEntries(fs.readdirSync(path.join(root, 'public/sounds/totem')).filter((f) => f.endsWith('.mp3')).map((f) => [f.slice(0, -4), 'data:audio/mpeg;base64,' + fs.readFileSync(path.join(root, 'public/sounds/totem', f)).toString('base64')]))
const bgDir = path.join(root, 'docs/elvis/totem-offline/fondos')
const backgrounds = Object.fromEntries(fs.readdirSync(bgDir).filter((f) => f.endsWith('.webp')).map((f) => [f.slice(0, -5), 'data:image/webp;base64,' + fs.readFileSync(path.join(bgDir, f)).toString('base64')]))
// Versión liviana de cada fondo (va antes del corte de las vistas previas): se usa hasta que carga la completa.
const sharp = (await import('sharp')).default
const lite = {}
for (const f of fs.readdirSync(bgDir).filter((f) => f.endsWith('.webp'))) lite[f.slice(0, -5)] = 'data:image/webp;base64,' + (await sharp(path.join(bgDir, f)).resize({ width: 360 }).webp({ quality: 35 }).toBuffer()).toString('base64')
const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><meta name="theme-color" content="#070707"><title>Tótem · Elvis Automotores (offline)</title><style>${css}</style></head><body><div id="root"></div><script>window.__TOTEM_SOUNDS__=${JSON.stringify(sounds)}</script><script>${js}</script><script>window.__TOTEM_BACKGROUNDS_LITE__=${JSON.stringify(lite)};window.dispatchEvent(new Event('elvis-settings'))</script><script>window.__TOTEM_BACKGROUNDS__=${JSON.stringify(backgrounds)};window.dispatchEvent(new Event('elvis-settings'))</script></body></html>`
// Control: los sonidos y la app tienen que entrar al principio del archivo. Algunas vistas previas (Claude Code) cortan
// el final de los archivos grandes; así lo que se corta son solo las fotos de fondo, nunca los sonidos ni el tótem.
// En la vista previa de Claude Code se vieron los fondos livianos, que terminan cerca de los 830 KB: el corte está más
// allá, así que 790 KB deja margen.
const essential = html.indexOf('<script>window.__TOTEM_BACKGROUNDS_LITE__')
if (essential > 790_000) { console.error(`ERROR: sonidos + app ocupan ${Math.round(essential / 1000)} KB (máximo 790 KB). Achicá los sonidos.`); process.exit(1) }
fs.writeFileSync(path.join(here, 'totem-offline.html'), html)
console.log('totem-offline.html', Math.round(html.length / 1024), 'KB')

// Revisión automática de cómo se ve (bordes dobles, tarjetas sin borde, contraste, cosas que se salen o se cortan).
// Se puede saltear con --sin-revisar. Todos los temas: node docs/elvis/totem-offline/revisar.mjs --todo
if (!process.argv.includes('--sin-revisar')) {
  const { spawnSync } = await import('node:child_process')
  const r = spawnSync(process.execPath, [path.join(here, 'revisar.mjs')], { stdio: 'inherit' })
  if (r.status) { console.error('\nEl HTML se generó, pero la revisión automática encontró problemas (arriba). Corregilos antes de entregarlo.'); process.exit(1) }
}
