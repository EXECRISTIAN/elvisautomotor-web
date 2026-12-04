import { getIntegrations } from '../actions'
import { IntegrationsPageClient } from './IntegrationsPageClient'

export async function IntegrationsPage() {
  const response = await getIntegrations()
  return (
    <IntegrationsPageClient
      initialWebhooks={response.success ? response.data.webhooks : []}
      initialAi={response.success ? response.data.ai : { active: false, provider: 'openai', baseURL: '', model: '', maxTokens: 4000, apiKeyPreview: '' }}
      envFallbackModel={response.success ? response.data.envFallbackModel : null}
      apiKeys={response.success ? response.data.apiKeys : []}
      initialError={response.success ? null : response.error}
    />
  )
}

export default IntegrationsPage
