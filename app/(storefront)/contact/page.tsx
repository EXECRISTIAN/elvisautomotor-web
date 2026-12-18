import type { Metadata } from 'next'
import { site } from '@/features/site'

export const dynamic = 'force-dynamic'

export { ContactPage as default } from '@/features/storefront/screens/ContactPage'

export const metadata: Metadata = { title: 'Contacto', description: `Escríbenos por WhatsApp o visítanos en ${site.brand.name}. Horarios y dirección.` }
