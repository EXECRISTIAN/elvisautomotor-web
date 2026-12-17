import { TOTEM_REASONS, TOTEM_STATUS_LABELS } from '../totem/options'
import { WEBHOOK_EVENTS } from '../webhooks/catalog'
import { site } from '@/features/site'

// Descripción OpenAPI 3.1 de /api/v1. Sirve para Postman, n8n, Make, Power Automate (conector
// personalizado), acciones de ChatGPT, herramientas de Gemini o Claude, etc.

const error = { $ref: '#/components/schemas/Error' }

export function openApiSpec(origin: string) {
  return {
    openapi: '3.1.0',
    info: {
      title: `${site.brand.name} API`,
      version: '1.0.0',
      description: [
        'API para conectar servicios propios con el sistema de la concesionaria.',
        'Autenticación: encabezado `Authorization: Bearer of_...` con una clave creada en Panel → Integraciones → API.',
        'Cada clave solo puede lo que permiten sus permisos (inventario, consultas, etc.).',
        `Eventos salientes (webhooks): ${WEBHOOK_EVENTS.map((e) => e.value).join(', ')}. Se firman con X-Webhook-Signature: t=<unix>,v1=<HMAC-SHA256 hex de "<t>.<cuerpo>" con el secreto de la conexión>.`,
      ].join('\n\n'),
    },
    servers: [{ url: `${origin}/api/v1` }],
    security: [{ apiKey: [] }],
    paths: {
      '/vehicles': {
        get: {
          operationId: 'listVehicles',
          summary: 'Autos en inventario',
          description: 'Permiso: read_inventory.',
          parameters: [
            { name: 'status', in: 'query', schema: { type: 'string', default: 'available' }, description: 'available, pending, sold… o "all".' },
            { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Busca en marca, modelo, versión, patente/VIN o stock.' },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 50, maximum: 200 } },
            { name: 'offset', in: 'query', schema: { type: 'integer', default: 0 } },
          ],
          responses: { 200: { description: 'Lista', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: { $ref: '#/components/schemas/Vehicle' } } } } } } }, 401: { description: 'Sin clave', content: { 'application/json': { schema: error } } } },
        },
      },
      '/vehicles/{id}': {
        get: {
          operationId: 'getVehicle',
          summary: 'Un auto',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 200: { description: 'Auto', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Vehicle' } } } } } }, 404: { description: 'No existe', content: { 'application/json': { schema: error } } } },
        },
      },
      '/leads': {
        get: {
          operationId: 'listLeads',
          summary: 'Consultas del CRM (más nuevas primero)',
          description: 'Permiso: write_leads.',
          parameters: [
            { name: 'status', in: 'query', schema: { type: 'string' } },
            { name: 'since', in: 'query', schema: { type: 'string', format: 'date-time' }, description: 'Solo las creadas desde esta fecha.' },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 50, maximum: 200 } },
            { name: 'offset', in: 'query', schema: { type: 'integer', default: 0 } },
          ],
          responses: { 200: { description: 'Lista', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: { $ref: '#/components/schemas/Lead' } } } } } } } },
        },
        post: {
          operationId: 'createLead',
          summary: 'Cargar una consulta en el CRM',
          description: 'Permiso: write_leads. Si el cliente ya existe (mismo email o teléfono) se vincula a su ficha. Mandá Idempotency-Key para no duplicar si reintentás.',
          parameters: [{ name: 'Idempotency-Key', in: 'header', schema: { type: 'string' } }],
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LeadInput' } } } },
          responses: { 201: { description: 'Creada', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'object', properties: { id: { type: 'string' }, customerId: { type: 'string' }, assignedToId: { type: ['string', 'null'] }, reused: { type: 'boolean' } } } } } } } }, 400: { description: 'Datos inválidos', content: { 'application/json': { schema: error } } } },
        },
      },
      '/totem/visits': {
        get: {
          operationId: 'listTotemVisits',
          summary: 'Visitas registradas en el tótem',
          description: 'Permiso: write_leads.',
          parameters: [
            { name: 'status', in: 'query', schema: { type: 'string', enum: Object.keys(TOTEM_STATUS_LABELS) } },
            { name: 'since', in: 'query', schema: { type: 'string', format: 'date-time' } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 50, maximum: 200 } },
          ],
          responses: { 200: { description: 'Lista', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: { $ref: '#/components/schemas/TotemVisit' } } } } } } } },
        },
      },
      '/totem/visits/{id}': {
        patch: {
          operationId: 'updateTotemVisit',
          summary: 'Cambiar el estado de una visita',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: {
            action: { type: 'string', enum: ['call', 'recall', 'transfer', 'done', 'left', 'requeue'], description: 'call: llamar (a locationId, o al lugar asignado); recall: volver a llamar; transfer: terminó en este punto y espera para locationId; done, left, requeue.' },
            locationId: { type: 'string', description: 'Lugar de atención (Panel → Tótem → Lugares).' },
            status: { type: 'string', enum: Object.keys(TOTEM_STATUS_LABELS), description: 'Forma anterior: attending = call, waiting = requeue.' },
            notes: { type: 'string' },
          } } } } },
          responses: { 200: { description: 'Actualizada', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/TotemVisit' } } } } } } },
        },
      },
    },
    components: {
      securitySchemes: { apiKey: { type: 'http', scheme: 'bearer', description: 'Clave of_... de Panel → Integraciones → API' } },
      schemas: {
        Error: { type: 'object', properties: { error: { type: 'object', properties: { code: { type: 'string' }, message: { type: 'string' } } } } },
        Vehicle: {
          type: 'object',
          properties: {
            id: { type: 'string' }, stockNumber: { type: 'string' }, vin: { type: 'string' }, year: { type: 'integer' }, make: { type: 'string' },
            model: { type: 'string' }, trim: { type: 'string' }, condition: { type: 'string' }, status: { type: 'string' }, mileage: { type: ['integer', 'null'] },
            priceCents: { type: ['number', 'null'] }, exteriorColor: { type: 'string' }, fuelType: { type: ['string', 'null'] }, transmission: { type: ['string', 'null'] },
            createdAt: { type: 'string', format: 'date-time' }, updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        Lead: {
          type: 'object',
          properties: {
            id: { type: 'string' }, createdAt: { type: 'string', format: 'date-time' }, firstName: { type: 'string' }, lastName: { type: 'string' },
            email: { type: 'string' }, phone: { type: 'string' }, source: { type: 'string' }, status: { type: 'string' }, timeframe: { type: ['string', 'null'] },
            notes: { type: 'string' }, interestedVehicle: { type: ['object', 'null'], properties: { id: { type: 'string' }, year: { type: 'integer' }, make: { type: 'string' }, model: { type: 'string' } } },
            assignedSalesperson: { type: ['object', 'null'], properties: { id: { type: 'string' }, name: { type: 'string' } } },
          },
        },
        LeadInput: {
          type: 'object',
          required: ['firstName', 'lastName'],
          properties: {
            firstName: { type: 'string' }, lastName: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string', description: 'Email o teléfono: al menos uno.' },
            source: { type: 'string', enum: ['website', 'phone', 'walk-in', 'referral', 'ad', 'social', 'third-party'], default: 'third-party' },
            timeframe: { type: 'string', enum: ['immediately', 'this-week', 'this-month', 'just-looking'] },
            notes: { type: 'string' }, interestedVehicleId: { type: 'string' }, tradeInVehicle: { type: 'string' },
          },
        },
        TotemVisit: {
          type: 'object',
          properties: {
            id: { type: 'string' }, createdAt: { type: 'string', format: 'date-time' }, ticketCode: { type: 'string' }, identification: { type: 'string' },
            phone: { type: 'string' }, name: { type: 'string' }, reason: { type: 'string', enum: TOTEM_REASONS.map((r) => r.key) }, vehicleDetail: { type: 'string' },
            status: { type: 'string' }, attendedAt: { type: ['string', 'null'] }, lead: { type: ['object', 'null'], properties: { id: { type: 'string' } } },
          },
        },
      },
    },
  }
}
