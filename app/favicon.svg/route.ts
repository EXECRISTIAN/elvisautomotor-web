// Favicon generado desde site.config.ts: iniciales del nombre sobre el color de la marca.
// Para usar uno propio, poner el archivo en /public y apuntar brand.favicon a él.
import { site } from '@/features/site'
import { initials } from '@/features/site/SiteLogo'
import { brandColors } from '@/features/site/themes'

export const dynamic = 'force-static'

export function GET() {
  const { accent, background } = brandColors()
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="${background}"/><rect x="4" y="4" width="56" height="56" rx="9" fill="none" stroke="${accent}" stroke-width="3"/><text x="32" y="42" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="26" font-weight="700" fill="${accent}">${initials(site.brand.name)}</text></svg>`
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' } })
}
