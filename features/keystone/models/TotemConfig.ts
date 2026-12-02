import { list } from '@keystone-6/core'
import { checkbox, integer, text } from '@keystone-6/core/fields'

import { permissions } from '../access'
import { TOTEM_DEFAULTS, TOTEM_ID_OPTIONS, TOTEM_REASONS } from '../../totem/options'
import { trackingFields } from './trackingFields'

// Configuración del tótem de bienvenida (pantalla táctil del salón, /totem).
// Registro único: cada forma de identificarse y cada motivo de visita se activa o desactiva acá
// (o desde Panel → Tótem). La pantalla lee esta configuración con publicTotemConfig.
const idFields = Object.fromEntries(TOTEM_ID_OPTIONS.map((o) => [
  o.field,
  checkbox({ label: `Identificarse: ${o.label.toLowerCase()}`, defaultValue: (TOTEM_DEFAULTS as any)[o.field] }),
]))
const reasonFields = Object.fromEntries(TOTEM_REASONS.map((r) => [
  r.field,
  checkbox({ label: `Motivo: ${r.label}`, defaultValue: r.defaultOn, ui: { description: r.hint } }),
]))

export const TotemConfig = list({
  isSingleton: true,
  access: {
    operation: {
      query: permissions.canAccessLeads,
      create: permissions.canManageSettings,
      update: permissions.canManageSettings,
      delete: () => false,
    },
  },
  ui: {
    label: 'Configuración del tótem',
    singular: 'Configuración del tótem',
    plural: 'Configuración del tótem',
    hideDelete: true,
  },
  fields: {
    ...trackingFields,
    active: checkbox({ label: 'Tótem encendido', defaultValue: TOTEM_DEFAULTS.active, ui: { description: 'Apagado, la pantalla muestra solo el saludo y no registra visitas.' } }),
    welcomeTitle: text({ label: 'Título de bienvenida', defaultValue: TOTEM_DEFAULTS.welcomeTitle, validation: { length: { max: 120 } } }),
    welcomeSubtitle: text({ label: 'Subtítulo', defaultValue: TOTEM_DEFAULTS.welcomeSubtitle, validation: { length: { max: 160 } } }),
    thankYouMessage: text({ label: 'Mensaje final', defaultValue: TOTEM_DEFAULTS.thankYouMessage, validation: { length: { max: 200 } } }),
    ...idFields,
    askName: checkbox({ label: 'Pedir el nombre (opcional para el cliente)', defaultValue: TOTEM_DEFAULTS.askName }),
    askVehicle: checkbox({ label: 'Preguntar qué auto trae (venta, plan canje, 0 km)', defaultValue: TOTEM_DEFAULTS.askVehicle }),
    showTurnNumber: checkbox({ label: 'Mostrar número de turno', defaultValue: TOTEM_DEFAULTS.showTurnNumber }),
    ...reasonFields,
    idleSeconds: integer({ label: 'Volver al inicio tras (segundos sin tocar)', defaultValue: TOTEM_DEFAULTS.idleSeconds, validation: { min: 15, max: 300 } }),
  },
})
