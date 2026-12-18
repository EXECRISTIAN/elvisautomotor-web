// Ícono generado desde site.config.ts: iniciales sobre el color de la marca.
import { ImageResponse } from 'next/og'
import { site } from '@/features/site'
import { initials } from '@/features/site/SiteLogo'
import { brandColors } from '@/features/site/themes'

export const size = { width: 512, height: 512 }
export const contentType = 'image/png'

export default function Icon() {
  const { accent, background } = brandColors()
  const s = size.width
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background, color: accent, fontSize: s * 0.42, fontWeight: 700 }}>
        {initials(site.brand.name)}
      </div>
    ),
    size,
  )
}
