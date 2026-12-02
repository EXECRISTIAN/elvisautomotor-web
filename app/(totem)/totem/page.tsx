import { getTotemConfig } from '@/features/totem/actions'
import { TotemScreen } from '@/features/totem/TotemScreen'
import { loadStorefrontBusiness } from '@/features/storefront/lib/data/storefront-business'

export const dynamic = 'force-dynamic'

export default async function TotemPage() {
  const [config, settings] = await Promise.all([getTotemConfig(), loadStorefrontBusiness()])
  const rooftopSlug = settings.status === 'ready' ? settings.business.rooftopSlug : ''
  return <TotemScreen initialConfig={config} rooftopSlug={rooftopSlug || ''} />
}
