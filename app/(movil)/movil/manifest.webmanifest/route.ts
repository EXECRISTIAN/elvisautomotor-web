// Manifiesto de la app instalable del personal (Android, iPhone/iPad, computadoras).
import { site } from '@/features/site'

export function GET() {
  const manifest = {
    id: '/movil',
    name: `${site.brand.name} · ${site.apps.mobileName}`,
    short_name: site.apps.mobileName,
    description: `Clientes y consultas de ${site.brand.name} en el celular o la tablet, también sin conexión.`,
    lang: site.locale.lang,
    start_url: '/movil',
    scope: '/movil',
    display: 'standalone',
    orientation: 'any',
    background_color: '#070707',
    theme_color: '#070707',
    categories: ['business', 'productivity'],
    icons: [
      { src: '/movil-icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/movil-icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/movil-icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Nuevo cliente', url: '/movil#nuevo', icons: [{ src: '/movil-icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Pendientes de hoy', url: '/movil#pendientes', icons: [{ src: '/movil-icons/icon-192.png', sizes: '192x192' }] },
    ],
  }
  return new Response(JSON.stringify(manifest), { headers: { 'content-type': 'application/manifest+json; charset=utf-8', 'cache-control': 'no-cache' } })
}
