import { list } from '@keystone-6/core'
import { integer, relationship, select, text, timestamp } from '@keystone-6/core/fields'

import { permissions } from '../access'
import { TOTEM_ID_LABELS, TOTEM_REASONS, TOTEM_STATUS_LABELS } from '../../totem/options'
import { emitTotemVisitUpdated } from '../../webhooks/events'
import { trackingFields } from './trackingFields'

// Cada ingreso registrado en el tótem de bienvenida. Lo crea solo la mutación pública
// submitTotemVisit; el personal lo ve y lo marca como atendido en Panel → Tótem.
export const TotemVisit = list({
  access: {
    operation: {
      query: permissions.canAccessLeads,
      create: () => false,
      update: permissions.canAccessLeads,
      delete: permissions.canManageSettings,
    },
  },
  hooks: {
    // Aviso a las conexiones salientes cuando el personal cambia el estado de la visita.
    afterOperation: async ({ operation, item, originalItem, context }: any) => {
      if (operation !== 'update' || !item || item.status === originalItem?.status) return
      await emitTotemVisitUpdated(context, String(item.id)).catch(() => {})
    },
  },
  ui: {
    label: 'Visitas del tótem',
    singular: 'Visita del tótem',
    plural: 'Visitas del tótem',
    hideCreate: true,
    listView: {
      initialColumns: ['createdAt', 'ticketCode', 'name', 'identification', 'reason', 'status'],
      initialSort: { field: 'createdAt', direction: 'DESC' },
    },
  },
  fields: {
    ...trackingFields,
    ticketCode: text({ label: 'Código de turno', access: { update: () => false } }),
    // Fila a la que pertenece el código ('#' solo número, una letra, o '*' aleatorio): cada fila numera aparte.
    ticketSeries: text({ label: 'Fila del turno', access: { update: () => false }, ui: { itemView: { fieldMode: 'hidden' }, listView: { fieldMode: 'hidden' } } }),
    turnNumber: integer({ label: 'Orden en su fila', access: { update: () => false } }),
    identification: select({
      label: 'Se identificó con',
      type: 'string',
      options: Object.entries(TOTEM_ID_LABELS).map(([value, label]) => ({ label, value })),
      defaultValue: 'anonymous',
      validation: { isRequired: true },
      access: { update: () => false },
    }),
    dni: text({ label: 'DNI', access: { update: () => false }, isIndexed: true }),
    phone: text({ label: 'Celular', access: { update: () => false }, isIndexed: true }),
    name: text({ label: 'Nombre' }),
    reason: select({
      label: 'Motivo',
      type: 'string',
      options: TOTEM_REASONS.map((r) => ({ label: r.label, value: r.key })),
      validation: { isRequired: true },
    }),
    vehicleDetail: text({ label: 'Auto que trae' }),
    customer: relationship({ ref: 'Customer', label: 'Cliente (si ya existe)', ui: { displayMode: 'select', labelField: 'firstName' } }),
    lead: relationship({ ref: 'Lead', label: 'Consulta en el CRM', ui: { displayMode: 'select', labelField: 'firstName' }, access: { update: () => false } }),
    previousVisits: integer({ label: 'Visitas anteriores', defaultValue: 0, access: { update: () => false } }),
    status: select({
      label: 'Estado',
      type: 'string',
      options: Object.entries(TOTEM_STATUS_LABELS).map(([value, label]) => ({ label, value })),
      defaultValue: 'waiting',
      validation: { isRequired: true },
    }),
    attendedBy: relationship({ ref: 'User', label: 'Atendido por', ui: { displayMode: 'select', labelField: 'name' } }),
    // Hora del último llamado (lo que muestra la pantalla de turnos). "Volver a llamar" la renueva.
    calledAt: timestamp({ label: 'Llamado a las' }),
    attendedAt: timestamp({ label: 'Atendido a las' }),
    // Lugar al que se lo llamó (o al que tiene que ir cuando lo llamen, si se lo pasó a otro punto).
    location: relationship({ ref: 'TotemLocation', label: 'Lugar', ui: { displayMode: 'select', labelField: 'name' } }),
    announcementText: text({ label: 'Frase del último llamado', access: { update: () => false } }),
    announcementAudioKey: text({ label: 'Audio del último llamado', access: { update: () => false }, ui: { itemView: { fieldMode: 'hidden' }, listView: { fieldMode: 'hidden' } } }),
    notes: text({ label: 'Notas', ui: { displayMode: 'textarea' } }),
  },
})
