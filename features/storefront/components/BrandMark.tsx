'use client'

import Link from 'next/link'
import { SiteLogo } from '@/features/site/SiteLogo'
import { useStorefrontBusiness } from './StorefrontBusinessProvider'

export { splitName as splitBrandName } from '@/features/site/SiteLogo'

// Logo del sitio (site.config.ts → brand.logo) con el nombre cargado en Configuración.
export function BrandMark({ size = 'md', className = '' }: { size?: 'md' | 'lg'; className?: string }) {
  const business = useStorefrontBusiness()
  return (
    <Link href="/" className={`flex min-h-11 min-w-0 items-center ${className}`} aria-label={`${business.shortName}, inicio`}>
      <SiteLogo name={business.shortName} title={business.shortName} className={size === 'lg' ? 'h-14 w-auto' : 'h-10 w-auto md:h-12'} />
    </Link>
  )
}
