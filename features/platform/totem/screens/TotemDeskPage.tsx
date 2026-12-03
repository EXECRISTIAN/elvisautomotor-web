import { getTotemDesk } from '../actions'
import { TotemDeskPageClient } from './TotemDeskPageClient'

export async function TotemDeskPage() {
  const response = await getTotemDesk(1)
  return (
    <TotemDeskPageClient
      initialSettings={response.success ? response.data.settings : {}}
      initialVisits={response.success ? response.data.visits : []}
      initialLocations={response.success ? response.data.locations : []}
      initialInsights={response.success ? response.data.insights : null}
      users={response.success ? response.data.users : []}
      me={response.success ? response.data.me : null}
      canEdit={response.success ? response.data.canEdit : false}
      initialError={response.success ? null : response.error}
    />
  )
}

export default TotemDeskPage
