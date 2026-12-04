import { list } from '@keystone-6/core'
import { relationship, select, text, timestamp } from '@keystone-6/core/fields'

import { permissions } from '../access'
import { trackingFields } from './trackingFields'

// Cada llamado de una visita a un lugar. De acá se aprende el recorrido típico de cada cliente
// (por ejemplo: Recepción → Ventas → Financiación) para sugerir el siguiente paso.
export const TotemVisitStep = list({
  access: {
    operation: {
      query: permissions.canAccessLeads,
      create: () => false,
      update: () => false,
      delete: permissions.canManageSettings,
    },
  },
  ui: {
    label: 'Recorrido de visitas',
    singular: 'Paso de una visita',
    plural: 'Pasos de visitas',
    hideCreate: true,
    listView: { initialColumns: ['calledAt', 'visit', 'locationName', 'reason', 'outcome'], initialSort: { field: 'calledAt', direction: 'DESC' } },
  },
  fields: {
    ...trackingFields,
    visit: relationship({ ref: 'TotemVisit', label: 'Visita', ui: { displayMode: 'select', labelField: 'ticketCode' } }),
    location: relationship({ ref: 'TotemLocation', label: 'Lugar', ui: { displayMode: 'select', labelField: 'name' } }),
    locationName: text({ label: 'Lugar (como se llamaba)' }),
    reason: text({ label: 'Motivo' }),
    calledBy: relationship({ ref: 'User', label: 'Llamó', ui: { displayMode: 'select', labelField: 'name' } }),
    calledAt: timestamp({ label: 'Llamado', db: { isNullable: true } }),
    finishedAt: timestamp({ label: 'Terminó', db: { isNullable: true } }),
    outcome: select({
      label: 'Cómo terminó',
      type: 'string',
      options: [
        { label: 'En curso', value: 'open' },
        { label: 'Pasó a otro lugar', value: 'next' },
        { label: 'Atendido', value: 'done' },
        { label: 'Se fue', value: 'left' },
        { label: 'Volvió a la fila', value: 'requeue' },
      ],
      defaultValue: 'open',
    }),
  },
})
