import type { Metadata } from 'next'
import { site } from '@/features/site'

export { NosotrosPage as default } from '@/features/storefront/screens/NosotrosPage'

export const metadata: Metadata = {
  title: 'Nosotros',
  description: `Quiénes somos: ${site.brand.name}.`,
}
