import { Suspense } from 'react'
import type { Metadata } from 'next'

import { PageFallback } from '@/features/storefront/components/PageFallback'
import { ServicePage } from '@/features/storefront/screens/ServicePage'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Taller' }

export default function Page() {
  return <Suspense fallback={<PageFallback />}><ServicePage /></Suspense>
}
