import { list } from '@keystone-6/core'
import { checkbox, integer, select, text } from '@keystone-6/core/fields'

import { permissions } from '../access'
import { AI_PROVIDER_PRESETS, aiBaseUrlProblem } from '../../ai/providers'
import { sealSecret, secretPreview } from '../../ai/secretBox'
import { trackingFields } from './trackingFields'

// Proveedor de IA del asistente del panel (cualquiera con API compatible con OpenAI).
// La clave se guarda cifrada y nunca se devuelve: al escribirla se reemplaza.
export const AiProviderConfig = list({
  isSingleton: true,
  access: {
    operation: {
      query: permissions.canManageSettings,
      create: permissions.canManageSettings,
      update: permissions.canManageSettings,
      delete: () => false,
    },
  },
  hooks: {
    resolveInput: async ({ resolvedData }: any) => {
      if (typeof resolvedData.apiKeySealed === 'string') {
        const plain = resolvedData.apiKeySealed.trim()
        resolvedData.apiKeySealed = plain ? sealSecret(plain) : ''
        resolvedData.apiKeyPreview = secretPreview(plain)
      }
      if (typeof resolvedData.baseURL === 'string') resolvedData.baseURL = resolvedData.baseURL.trim().replace(/\/+$/, '')
      return resolvedData
    },
    validate: async ({ resolvedData, addValidationError }: any) => {
      if (typeof resolvedData.baseURL === 'string' && resolvedData.baseURL) {
        const problem = aiBaseUrlProblem(resolvedData.baseURL)
        if (problem) addValidationError(problem)
      }
    },
  },
  ui: { label: 'Inteligencia artificial', singular: 'Inteligencia artificial', plural: 'Inteligencia artificial', hideDelete: true },
  fields: {
    ...trackingFields,
    active: checkbox({ label: 'Usar este proveedor', defaultValue: false }),
    provider: select({
      label: 'Proveedor',
      type: 'string',
      options: AI_PROVIDER_PRESETS.map((p) => ({ label: p.label, value: p.value })),
      defaultValue: 'openai',
    }),
    baseURL: text({ label: 'Dirección de la API', validation: { length: { max: 500 } } }),
    model: text({ label: 'Modelo', validation: { length: { max: 200 } } }),
    maxTokens: integer({ label: 'Máximo de tokens por respuesta', defaultValue: 4000, validation: { min: 100, max: 200000 } }),
    // Se escribe la clave en texto y el hook la guarda cifrada. Nunca se lee por la API.
    apiKeySealed: text({
      label: 'Clave de la API',
      access: { read: () => false },
      ui: { itemView: { fieldMode: 'edit' }, listView: { fieldMode: 'hidden' } },
    }),
    apiKeyPreview: text({ label: 'Clave guardada', access: { create: () => false, update: () => false } }),
  },
})
