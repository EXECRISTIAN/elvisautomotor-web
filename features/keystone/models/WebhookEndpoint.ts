import { list } from '@keystone-6/core'
import { checkbox, integer, json, select, text, timestamp } from '@keystone-6/core/fields'

import { permissions } from '../access'
import { cleanWebhookEvents, WEBHOOK_PRESETS } from '../../webhooks/catalog'
import { newWebhookSecret } from '../../webhooks/deliver'
import { webhookUrlProblem } from '../../webhooks/urlSafety'
import { trackingFields } from './trackingFields'

// Conexión saliente: a dónde avisar cuando pasa algo (Google Chat, Teams, Power Automate, Zapier,
// Make, n8n o un servicio propio). El envío vive en features/webhooks/deliver.ts.
export const WebhookEndpoint = list({
  access: {
    operation: {
      query: permissions.canManageSettings,
      create: permissions.canManageSettings,
      update: permissions.canManageSettings,
      delete: permissions.canManageSettings,
    },
  },
  hooks: {
    resolveInput: async ({ operation, resolvedData }: any) => {
      if (operation === 'create' && !resolvedData.secret) resolvedData.secret = newWebhookSecret()
      if (resolvedData.events !== undefined) resolvedData.events = cleanWebhookEvents(resolvedData.events)
      if (typeof resolvedData.url === 'string') resolvedData.url = resolvedData.url.trim()
      return resolvedData
    },
    validate: async ({ resolvedData, addValidationError }: any) => {
      if (typeof resolvedData.url === 'string') {
        const problem = webhookUrlProblem(resolvedData.url)
        if (problem) addValidationError(problem)
      }
    },
  },
  ui: {
    label: 'Conexiones (webhooks)',
    singular: 'Conexión',
    plural: 'Conexiones',
    listView: { initialColumns: ['name', 'preset', 'active', 'lastStatus', 'lastDeliveredAt'] },
  },
  fields: {
    ...trackingFields,
    name: text({ label: 'Nombre', validation: { isRequired: true, length: { max: 80 } } }),
    preset: select({
      label: 'Servicio',
      type: 'string',
      options: WEBHOOK_PRESETS.map((p) => ({ label: p.label, value: p.value })),
      defaultValue: 'generic',
      validation: { isRequired: true },
    }),
    url: text({ label: 'Dirección (https)', validation: { isRequired: true, length: { max: 2000 } } }),
    events: json({ label: 'Eventos', defaultValue: ['lead.created', 'totem.visit.created'] }),
    secret: text({ label: 'Secreto para verificar la firma', access: { update: () => false }, ui: { createView: { fieldMode: 'hidden' }, itemView: { fieldMode: 'read' }, listView: { fieldMode: 'hidden' } } }),
    active: checkbox({ label: 'Activa', defaultValue: true }),
    lastEvent: text({ label: 'Último evento', access: { create: () => false, update: () => false } }),
    lastStatus: integer({ label: 'Última respuesta', access: { create: () => false, update: () => false } }),
    lastError: text({ label: 'Último error', access: { create: () => false, update: () => false } }),
    lastDeliveredAt: timestamp({ label: 'Último envío', access: { create: () => false, update: () => false } }),
  },
})
