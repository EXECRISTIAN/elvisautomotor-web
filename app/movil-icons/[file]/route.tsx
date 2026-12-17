// Íconos de la app del celular (/movil) generados desde site.config.ts: iniciales sobre el color de la marca.
import { ImageResponse } from 'next/og'
import { site } from '@/features/site'
import { initials } from '@/features/site/SiteLogo'
import { brandColors } from '@/features/site/themes'

const SIZES: Record<string, { size: number; maskable?: boolean }> = {
  'icon-192.png': { size: 192 },
  'icon-512.png': { size: 512 },
  'maskable-512.png': { size: 512, maskable: true },
  'apple-touch-icon.png': { size: 180, maskable: true },
}

export const dynamic = 'force-static'

export function generateStaticParams() {
  return Object.keys(SIZES).map((file) => ({ file }))
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const spec = SIZES[(await params).file]
  if (!spec) return new Response('No encontrado', { status: 404 })
  const { size, maskable } = spec
  const { accent, background } = brandColors()
  const inset = maskable ? size * 0.2 : size * 0.08
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background }}>
        <div style={{ position: 'absolute', top: inset, left: inset, right: inset, bottom: inset, border: `${Math.round(size * 0.03)}px solid ${accent}`, borderRadius: size * 0.1 }} />
        <div style={{ display: 'flex', color: accent, fontSize: size * (maskable ? 0.3 : 0.38), fontWeight: 700, letterSpacing: size * 0.01 }}>
          {initials(site.brand.name)}
        </div>
      </div>
    ),
    { width: size, height: size },
  )
}
