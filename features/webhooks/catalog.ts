// Catálogo de conexiones salientes (webhooks). Compartido entre el servidor y el panel.
// Los avisos salen en el momento en que pasa el hecho, una sola vez: no hay colas, reintentos
// ni tareas programadas. Si el servicio de destino no responde, queda anotado el error.

export const WEBHOOK_EVENTS = [
  { value: 'lead.created', label: 'Nueva consulta en el CRM', hint: 'Web, financiación, permuta, turnos y tótem.' },
  { value: 'totem.visit.created', label: 'Llegó alguien a la agencia', hint: 'Cada registro en el tótem, con su código.' },
  { value: 'totem.visit.updated', label: 'Cambió el estado de una visita', hint: 'Atendiendo, atendido o se fue.' },
] as const

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number]['value'] | 'test'

export const WEBHOOK_PRESETS = [
  { value: 'google-chat', label: 'Google Chat', group: 'Google', format: 'text', hint: 'En el espacio de Chat: Apps e integraciones → Webhooks → Agregar. Pegá la URL acá.', host: 'chat.googleapis.com' },
  { value: 'google-apps-script', label: 'Google Sheets / Apps Script', group: 'Google', format: 'json', hint: 'Publicá un Apps Script como aplicación web (doPost) que agregue una fila a tu planilla.', host: 'script.google.com' },
  { value: 'microsoft-teams', label: 'Microsoft Teams', group: 'Microsoft', format: 'teams', hint: 'En el canal: Flujos de trabajo → "Publicar en un canal cuando se recibe una solicitud de webhook". Pegá la URL.', host: '' },
  { value: 'power-automate', label: 'Power Automate (Excel, Outlook, Dynamics)', group: 'Microsoft', format: 'json', hint: 'Flujo con el disparador "Cuando se recibe una solicitud HTTP". Desde ahí podés escribir en Excel, Outlook o Dynamics 365.', host: '' },
  { value: 'slack', label: 'Slack', group: 'Otros', format: 'text', hint: 'Incoming Webhook de una app de Slack.', host: 'hooks.slack.com' },
  { value: 'zapier', label: 'Zapier', group: 'Otros', format: 'json', hint: 'Zap con "Webhooks by Zapier → Catch Hook".', host: 'hooks.zapier.com' },
  { value: 'make', label: 'Make', group: 'Otros', format: 'json', hint: 'Escenario con el módulo "Custom webhook".', host: '' },
  { value: 'n8n', label: 'n8n', group: 'Otros', format: 'json', hint: 'Nodo Webhook (método POST).', host: '' },
  { value: 'generic', label: 'Servicio propio (JSON)', group: 'Otros', format: 'json', hint: 'Recibe un POST JSON firmado con X-Webhook-Signature (HMAC-SHA256 del cuerpo con el secreto).', host: '' },
] as const

export type WebhookPreset = (typeof WEBHOOK_PRESETS)[number]['value']

export function cleanWebhookPreset(value: unknown): WebhookPreset {
  return (WEBHOOK_PRESETS.find((p) => p.value === value)?.value ?? 'generic') as WebhookPreset
}

export function cleanWebhookEvents(value: unknown): string[] {
  const list = Array.isArray(value) ? value.map(String) : []
  return WEBHOOK_EVENTS.map((e) => e.value).filter((e) => list.includes(e))
}
