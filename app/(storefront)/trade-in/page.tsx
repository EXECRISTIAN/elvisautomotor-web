import { Suspense } from 'react'
import type { Metadata } from 'next'

import { PageFallback } from '@/features/storefront/components/PageFallback'
import { TradeInPage } from '@/features/storefront/screens/TradeInPage'
import { site } from '@/features/site'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: site.content.tradeInTitle }

export default function Page() {
  return <Suspense fallback={<PageFallback />}><TradeInPage /></Suspense>
}
