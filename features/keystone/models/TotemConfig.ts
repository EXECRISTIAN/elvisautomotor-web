import { list } from '@keystone-6/core'
import { checkbox, integer, json, select, text } from '@keystone-6/core/fields'

import { permissions } from '../access'
import { TOTEM_DEFAULT_PREFIXES, TOTEM_DEFAULTS, TOTEM_ID_OPTIONS, TOTEM_REASONS, TOTEM_TICKET_FORMATS, TOTEM_TICKET_SEPARATORS, TOTEM_TICKET_TYPES } from '../../totem/options'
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
    createLead: checkbox({ label: 'Crear una consulta en el CRM cuando el cliente deja su celular', defaultValue: TOTEM_DEFAULTS.createLead }),
    boardActive: checkbox({ label: 'Pantalla de turnos (TV) encendida', defaultValue: TOTEM_DEFAULTS.boardActive }),
    boardTitle: text({ label: 'Título de la pantalla de turnos', defaultValue: TOTEM_DEFAULTS.boardTitle, validation: { length: { max: 60 } } }),
    boardShowNames: checkbox({ label: 'Pantalla de turnos: mostrar nombre y la inicial del apellido', defaultValue: TOTEM_DEFAULTS.boardShowNames }),
    boardShowAdvisor: checkbox({ label: 'Pantalla de turnos: mostrar qué asesor llama', defaultValue: TOTEM_DEFAULTS.boardShowAdvisor }),
    boardSound: checkbox({ label: 'Pantalla de turnos: sonido y voz al llamar', defaultValue: TOTEM_DEFAULTS.boardSound }),
    boardRecentMinutes: integer({ label: 'Pantalla de turnos: minutos que se ven los ya llamados', defaultValue: TOTEM_DEFAULTS.boardRecentMinutes, validation: { min: 5, max: 120 } }),
    showTurnNumber: checkbox({ label: 'Mostrar código de turno', defaultValue: TOTEM_DEFAULTS.showTurnNumber }),
    ticketType: select({
      label: 'Tipo de turno',
      type: 'string',
      options: TOTEM_TICKET_TYPES.map((t) => ({ label: t.label, value: t.value })),
      defaultValue: TOTEM_DEFAULTS.ticketType,
      validation: { isRequired: true },
    }),
    ticketFormat: select({
      label: 'Formato del código',
      type: 'string',
      options: TOTEM_TICKET_FORMATS.map((t) => ({ label: `${t.type === 'number' ? 'Número' : 'Letra y número'}: ${t.label}`, value: t.value })),
      defaultValue: TOTEM_DEFAULTS.ticketFormat,
      validation: { isRequired: true },
    }),
    ticketDigits: integer({ label: 'Dígitos del número (2 a 4)', defaultValue: TOTEM_DEFAULTS.ticketDigits, validation: { min: 2, max: 4 } }),
    ticketSeparator: select({
      label: 'Separador entre letras y números',
      type: 'string',
      options: TOTEM_TICKET_SEPARATORS.map((t) => ({ label: t.label, value: t.value })),
      defaultValue: TOTEM_DEFAULTS.ticketSeparator,
      validation: { isRequired: true },
    }),
    ticketPrefixes: json({ label: 'Dos letras de cada motivo', defaultValue: { ...TOTEM_DEFAULT_PREFIXES } }),
    ticketLetters: json({ label: 'Letra de cada motivo', defaultValue: Object.fromEntries(TOTEM_REASONS.map((r) => [r.key, r.letter])) }),
    ...reasonFields,
    idleSeconds: integer({ label: 'Volver al inicio tras (segundos sin tocar)', defaultValue: TOTEM_DEFAULTS.idleSeconds, validation: { min: 15, max: 300 } }),
  },
})
