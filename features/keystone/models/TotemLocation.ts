import { list } from '@keystone-6/core'
import { checkbox, integer, relationship, select, text } from '@keystone-6/core/fields'

import { permissions } from '../access'
import { trackingFields } from './trackingFields'
import { CALL_SOUNDS } from '../../totem/sounds'

// Lugares del salón a los que se llama a los clientes (Box 1, Escritorio de ventas, Financiación,
// Caja, Entregas…). Cada usuario puede tener su lugar: al tocar "Llamar", la pantalla de turnos
// muestra a dónde ir y, si está activado, cómo llegar.
export const TotemLocation = list({
  access: {
    operation: {
      query: permissions.canAccessLeads,
      create: permissions.canManageSettings,
      update: permissions.canManageSettings,
      delete: permissions.canManageSettings,
    },
  },
  ui: {
    label: 'Lugares de atención',
    singular: 'Lugar de atención',
    plural: 'Lugares de atención',
    listView: { initialColumns: ['name', 'active', 'sortOrder'], initialSort: { field: 'sortOrder', direction: 'ASC' } },
  },
  fields: {
    ...trackingFields,
    name: text({ label: 'Nombre o número', validation: { isRequired: true, length: { max: 60 } }, ui: { description: 'Lo que se ve y se dice: "Box 3", "Escritorio de Financiación", "Caja".' } }),
    directions: text({ label: 'Cómo llegar', validation: { length: { max: 240 } }, ui: { displayMode: 'textarea', description: 'Ej.: "Al fondo, a la derecha del 0 km en exhibición".' } }),
    showDirections: checkbox({ label: 'Mostrar y decir cómo llegar', defaultValue: false }),
    callSound: select({ label: 'Sonido de llamado de este lugar', type: 'string', options: [{ label: 'El general', value: 'default' }, ...CALL_SOUNDS.filter((c) => c.value !== 'custom').map((c) => ({ label: c.label, value: c.value }))], defaultValue: 'default' }),
    active: checkbox({ label: 'Activo', defaultValue: true }),
    sortOrder: integer({ label: 'Orden', defaultValue: 0 }),
    staff: relationship({ ref: 'User', many: true, label: 'Usuarios que atienden acá', ui: { displayMode: 'select', labelField: 'name' } }),
  },
})
