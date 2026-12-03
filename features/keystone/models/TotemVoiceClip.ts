import { list } from '@keystone-6/core'
import { integer, select, text } from '@keystone-6/core/fields'

import { permissions } from '../access'
import { trackingFields } from './trackingFields'

// Frases y audios de llamado ya creados por IA. La clave es un resumen (hash) del contenido: si la
// frase no cambia se reutiliza el mismo texto y el mismo audio; si cambia, se crea uno nuevo.
export const TotemVoiceClip = list({
  access: {
    operation: {
      query: permissions.canManageSettings,
      create: () => false,
      update: () => false,
      delete: permissions.canManageSettings,
    },
  },
  ui: {
    label: 'Audios de llamado (IA)',
    singular: 'Audio de llamado',
    plural: 'Audios de llamado',
    hideCreate: true,
    listView: { initialColumns: ['createdAt', 'kind', 'text', 'uses'] },
  },
  fields: {
    ...trackingFields,
    key: text({ label: 'Clave', isIndexed: 'unique', validation: { isRequired: true } }),
    kind: select({ label: 'Tipo', type: 'string', options: [{ label: 'Texto (IA)', value: 'text' }, { label: 'Audio', value: 'audio' }], defaultValue: 'audio' }),
    text: text({ label: 'Texto', ui: { displayMode: 'textarea' } }),
    provider: text({ label: 'Servicio' }),
    mime: text({ label: 'Formato' }),
    audioBase64: text({ label: 'Audio', ui: { itemView: { fieldMode: 'hidden' }, listView: { fieldMode: 'hidden' } } }),
    uses: integer({ label: 'Veces usado', defaultValue: 0 }),
  },
})
