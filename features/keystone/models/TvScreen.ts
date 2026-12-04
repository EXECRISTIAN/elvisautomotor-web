import { list } from '@keystone-6/core'
import { checkbox, integer, select, text, timestamp } from '@keystone-6/core/fields'

import { permissions } from '../access'
import { TV_DEFAULTS, TV_ORIENTATIONS, TV_THEMES, TV_VIEWS } from '../../tv/options'
import { trackingFields } from './trackingFields'

// Smart TV vinculados al sistema (app de Android TV o navegador del TV). Se vinculan con un código
// que muestra el TV (o solos, si se permite en la red local). La configuración de cada pantalla se
// cambia desde el panel o desde el mismo TV, y el TV la toma sola.
const SETTINGS_FIELDS = ['name', 'view', 'orientation', 'theme', 'colorBg', 'colorPanel', 'colorText', 'colorAccent', 'backgroundMode', 'backgroundUrl', 'backgroundData', 'backgroundDim', 'overscan', 'followAuto', 'updAuto', 'updEveryHours', 'updWhen', 'updFrom', 'updTo', 'status']

export const TvScreen = list({
  access: {
    operation: {
      query: permissions.canAccessLeads,
      create: () => false,
      update: permissions.canManageSettings,
      delete: permissions.canManageSettings,
    },
  },
  hooks: {
    // Cada cambio de configuración sube la versión: el TV la detecta y se actualiza solo.
    resolveInput: async ({ operation, resolvedData, item }: any) => {
      if (operation === 'update' && SETTINGS_FIELDS.some((f) => f in resolvedData)) {
        resolvedData.configVersion = Number(item?.configVersion ?? 0) + 1
      }
      return resolvedData
    },
  },
  ui: {
    label: 'Pantallas (Smart TV)',
    singular: 'Pantalla',
    plural: 'Pantallas (Smart TV)',
    hideCreate: true,
    listView: { initialColumns: ['name', 'status', 'view', 'orientation', 'lastSeenAt'] },
  },
  fields: {
    ...trackingFields,
    name: text({ label: 'Nombre', defaultValue: TV_DEFAULTS.name, validation: { length: { max: 60 } } }),
    status: select({
      label: 'Estado',
      type: 'string',
      options: [
        { label: 'Esperando vinculación', value: 'pending' },
        { label: 'Activa', value: 'active' },
        { label: 'Desactivada', value: 'disabled' },
      ],
      defaultValue: 'pending',
    }),
    deviceId: text({ label: 'Identificador del TV', isIndexed: 'unique', validation: { isRequired: true }, access: { update: () => false } }),
    pairCode: text({ label: 'Código de vinculación', isIndexed: true, access: { update: () => false } }),
    pairExpiresAt: timestamp({ label: 'El código vence', access: { update: () => false } }),
    pairSecretHash: text({ access: { read: () => false, update: () => false }, ui: { itemView: { fieldMode: 'hidden' }, listView: { fieldMode: 'hidden' } } }),
    tokenHash: text({ isIndexed: true, access: { read: () => false, update: () => false }, ui: { itemView: { fieldMode: 'hidden' }, listView: { fieldMode: 'hidden' } } }),
    view: select({ label: 'Qué muestra', type: 'string', options: TV_VIEWS.map((v) => ({ label: v.label, value: v.value })), defaultValue: TV_DEFAULTS.view }),
    orientation: select({ label: 'Orientación', type: 'string', options: TV_ORIENTATIONS.map((v) => ({ label: v.label, value: v.value })), defaultValue: TV_DEFAULTS.orientation }),
    theme: select({ label: 'Tema', type: 'string', options: TV_THEMES.map((v) => ({ label: v.label, value: v.value })), defaultValue: TV_DEFAULTS.theme }),
    colorBg: text({ label: 'Color de fondo', defaultValue: TV_DEFAULTS.colors.bg }),
    colorPanel: text({ label: 'Color de paneles', defaultValue: TV_DEFAULTS.colors.panel }),
    colorText: text({ label: 'Color del texto', defaultValue: TV_DEFAULTS.colors.text }),
    colorAccent: text({ label: 'Color de acento', defaultValue: TV_DEFAULTS.colors.accent }),
    backgroundMode: select({
      label: 'Imagen de fondo',
      type: 'string',
      options: [{ label: 'Sin imagen', value: 'none' }, { label: 'Imagen subida', value: 'upload' }, { label: 'Dirección de una imagen', value: 'url' }],
      defaultValue: 'none',
    }),
    backgroundUrl: text({ label: 'Dirección de la imagen (https)', validation: { length: { max: 500 } } }),
    backgroundData: text({ label: 'Imagen subida', ui: { itemView: { fieldMode: 'hidden' }, listView: { fieldMode: 'hidden' } } }),
    backgroundMime: text({ ui: { itemView: { fieldMode: 'hidden' }, listView: { fieldMode: 'hidden' } } }),
    backgroundDim: integer({ label: 'Oscurecer la imagen (%)', defaultValue: TV_DEFAULTS.backgroundDim, validation: { min: 0, max: 90 } }),
    overscan: integer({ label: 'Margen para bordes recortados (%)', defaultValue: TV_DEFAULTS.overscan, validation: { min: 0, max: 6 } }),
    followAuto: checkbox({ label: 'Seguir la configuración automática', defaultValue: TV_DEFAULTS.followAuto }),
    updAuto: checkbox({ label: 'Actualizar sola', defaultValue: TV_DEFAULTS.updates.auto }),
    updEveryHours: integer({ label: 'Buscar actualizaciones cada (horas)', defaultValue: TV_DEFAULTS.updates.everyHours, validation: { min: 1, max: 168 } }),
    updWhen: select({
      label: 'Instalar actualizaciones',
      type: 'string',
      options: [{ label: 'Apenas estén listas', value: 'ready' }, { label: 'En un horario', value: 'window' }],
      defaultValue: TV_DEFAULTS.updates.when,
    }),
    updFrom: text({ label: 'Horario de actualización: desde (HH:MM)', defaultValue: TV_DEFAULTS.updates.from, validation: { match: { regex: /^([01]\d|2[0-3]):[0-5]\d$/, explanation: 'Formato HH:MM' } } }),
    updTo: text({ label: 'Horario de actualización: hasta (HH:MM)', defaultValue: TV_DEFAULTS.updates.to, validation: { match: { regex: /^([01]\d|2[0-3]):[0-5]\d$/, explanation: 'Formato HH:MM' } } }),
    autoConfigVersion: text({ label: 'Configuración automática aplicada', access: { update: () => false } }),
    configVersion: integer({ label: 'Versión de la configuración', defaultValue: 1 }),
    lastSeenAt: timestamp({ label: 'Última conexión', access: { update: () => false } }),
    lastIp: text({ label: 'Dirección en la red', access: { update: () => false } }),
    platform: text({ label: 'Tipo', access: { update: () => false } }),
    model: text({ label: 'Modelo', access: { update: () => false } }),
    appVersion: text({ label: 'Versión de la app', access: { update: () => false } }),
  },
})
