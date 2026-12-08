import { list } from '@keystone-6/core'
import { checkbox, integer, json, password, select, text } from '@keystone-6/core/fields'

import { permissions } from '../access'
import { TOTEM_DEFAULT_PREFIXES, TOTEM_DEFAULTS, TOTEM_ID_OPTIONS, TOTEM_REASONS, TOTEM_TICKET_FORMATS, TOTEM_TICKET_SEPARATORS, TOTEM_TICKET_TYPES, TOTEM_VOICE_MODES, TOTEM_VOICE_TEXT_MODES } from '../../totem/options'
import { trackingFields } from './trackingFields'
import { CALL_SOUNDS } from '../../totem/sounds'
import { TTS_PRESETS } from '../../ai/ttsPresets'
import { sealSecret, secretPreview } from '../../ai/secretBox'
import { aiBaseUrlProblem } from '../../ai/providers'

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
  hooks: {
    // La clave del servicio de voz se guarda cifrada; nunca se devuelve, solo los últimos caracteres.
    resolveInput: async ({ resolvedData }: any) => {
      if (typeof resolvedData.ttsKeySealed === 'string') {
        const key = resolvedData.ttsKeySealed.trim()
        resolvedData.ttsKeySealed = key ? sealSecret(key) : ''
        resolvedData.ttsKeyPreview = secretPreview(key)
      }
      if (typeof resolvedData.ttsBaseURL === 'string') resolvedData.ttsBaseURL = resolvedData.ttsBaseURL.trim().replace(/\/+$/, '')
      return resolvedData
    },
    validate: async ({ resolvedData, addValidationError }: any) => {
      if (resolvedData.ttsBaseURL) {
        const problem = aiBaseUrlProblem(resolvedData.ttsBaseURL)
        if (problem) addValidationError(`Servicio de voz: ${problem}`)
      }
      if (resolvedData.callSoundUrl && !/^https:\/\/\S+$/i.test(resolvedData.callSoundUrl)) addValidationError('El sonido propio tiene que ser una dirección https://')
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
    registration: select({ label: 'Forma de registrarse', type: 'string', options: [{ label: 'Rápida (como está)', value: 'quick' }, { label: 'Completa: DNI, celular, nombre, apellido, motivo y auto', value: 'full' }], defaultValue: 'quick' }),
    askSurname: checkbox({ label: 'Pedir el apellido en un paso aparte (después del nombre)', defaultValue: false }),
    askVehicle: checkbox({ label: 'Preguntar qué auto trae (venta, plan canje, 0 km)', defaultValue: TOTEM_DEFAULTS.askVehicle }),
    createLead: checkbox({ label: 'Crear una consulta en el CRM cuando el cliente deja su celular', defaultValue: TOTEM_DEFAULTS.createLead }),
    boardActive: checkbox({ label: 'Pantalla de turnos (TV) encendida', defaultValue: TOTEM_DEFAULTS.boardActive }),
    boardTitle: text({ label: 'Título de la pantalla de turnos', defaultValue: TOTEM_DEFAULTS.boardTitle, validation: { length: { max: 60 } } }),
    boardShowNames: checkbox({ label: 'Pantalla de turnos: mostrar nombre y la inicial del apellido', defaultValue: TOTEM_DEFAULTS.boardShowNames }),
    boardSurname: select({ label: 'Pantalla de turnos: apellido', type: 'string', options: [{ label: 'Ocultar', value: 'hide' }, { label: 'Inicial', value: 'initial' }, { label: 'Completo', value: 'full' }], defaultValue: 'initial' }),
    boardShowAdvisor: checkbox({ label: 'Pantalla de turnos: mostrar qué asesor llama', defaultValue: TOTEM_DEFAULTS.boardShowAdvisor }),
    boardSound: checkbox({ label: 'Pantalla de turnos: sonido y voz al llamar', defaultValue: TOTEM_DEFAULTS.boardSound }),
    boardRecentMinutes: integer({ label: 'Pantalla de turnos: minutos que se ven los ya llamados', defaultValue: TOTEM_DEFAULTS.boardRecentMinutes, validation: { min: 5, max: 120 } }),
    // Lugares, recorridos y llamados.
    locationsEnabled: checkbox({ label: 'Llamar a un lugar (box, escritorio, caja…)', defaultValue: TOTEM_DEFAULTS.locationsEnabled }),
    showDirections: checkbox({ label: 'Mostrar y decir cómo llegar (en los lugares que lo tengan)', defaultValue: TOTEM_DEFAULTS.showDirections }),
    learnRoutes: checkbox({ label: 'Aprender el recorrido de los clientes y sugerir el siguiente lugar', defaultValue: TOTEM_DEFAULTS.learnRoutes }),
    screenTemplate: text({ label: 'Frase en pantalla', defaultValue: TOTEM_DEFAULTS.screenTemplate, validation: { length: { max: 240 } } }),
    voiceTemplate: text({ label: 'Frase en voz alta', defaultValue: TOTEM_DEFAULTS.voiceTemplate, validation: { length: { max: 400 } } }),
    callSound: select({ label: 'Sonido de llamado', type: 'string', options: CALL_SOUNDS.map((s) => ({ label: s.label, value: s.value })), defaultValue: TOTEM_DEFAULTS.callSound }),
    callSoundUrl: text({ label: 'Sonido propio (https://…mp3)', defaultValue: '', validation: { length: { max: 500 } } }),
    callVolume: integer({ label: 'Volumen (%)', defaultValue: TOTEM_DEFAULTS.callVolume, validation: { min: 5, max: 100 } }),
    callRepeat: integer({ label: 'Veces que se repite el llamado', defaultValue: TOTEM_DEFAULTS.callRepeat, validation: { min: 1, max: 3 } }),
    voiceMode: select({ label: 'Voz del llamado', type: 'string', options: TOTEM_VOICE_MODES.map((m) => ({ label: m.label, value: m.value })), defaultValue: TOTEM_DEFAULTS.voiceMode }),
    voiceTextMode: select({ label: 'Qué dice la voz', type: 'string', options: TOTEM_VOICE_TEXT_MODES.map((m) => ({ label: m.label, value: m.value })), defaultValue: TOTEM_DEFAULTS.voiceTextMode }),
    voiceAiInstructions: text({ label: 'Indicaciones para la IA', defaultValue: '', validation: { length: { max: 600 } }, ui: { displayMode: 'textarea' } }),
    ttsProvider: select({ label: 'Servicio de voz', type: 'string', options: TTS_PRESETS.map((p) => ({ label: p.label, value: p.value })), defaultValue: TOTEM_DEFAULTS.ttsProvider }),
    ttsBaseURL: text({ label: 'Dirección del servicio de voz', defaultValue: '', validation: { length: { max: 300 } } }),
    ttsModel: text({ label: 'Modelo de voz', defaultValue: '', validation: { length: { max: 80 } } }),
    ttsVoice: text({ label: 'Voz', defaultValue: '', validation: { length: { max: 80 } } }),
    ttsRegion: text({ label: 'Región (Azure)', defaultValue: '', validation: { length: { max: 40 } } }),
    // Se escribe la clave en texto y el hook la guarda cifrada. Nunca se lee por la API.
    ttsKeySealed: text({ label: 'Clave del servicio de voz', defaultValue: '', access: { read: () => false }, ui: { itemView: { fieldMode: 'edit' }, listView: { fieldMode: 'hidden' } } }),
    ttsKeyPreview: text({ label: 'Clave del servicio de voz', defaultValue: '', access: { update: () => false, create: () => false }, ui: { itemView: { fieldMode: 'read' } } }),
    // Smart TV
    tvAutoApprove: checkbox({ label: 'Vincular solos los TV de la red local (sin código)', defaultValue: false }),
    tvAppUpdates: checkbox({ label: 'Actualizar sola la app de los TV', defaultValue: true }),
    tvManifestUrl: text({ label: 'Punto de configuración automática (https://…json)', defaultValue: '', validation: { length: { max: 500 } } }),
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
