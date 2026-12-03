/**
 * Tipos compartidos entre la app del celular (/movil) y su API (/api/movil).
 * La app guarda todo en el teléfono (IndexedDB) y sincroniza con el sistema cuando hay conexión.
 */

export const MOVIL_API_VERSION = 1

export type MPerson = { id: string; name: string | null }

export type MCustomer = {
  id: string
  firstName: string
  lastName: string
  primaryEmail: string | null
  primaryPhone: string | null
  status: string | null
  preferredChannel: string | null
  household: string | null
  rooftopId: string | null
  createdAt: string
  updatedAt: string
}

export type MInteraction = {
  id: string
  interactionType: string | null
  outcome: string | null
  notes: string | null
  date: string | null
  followUpDate: string | null
  performedBy: string | null
}

export type MTask = {
  id: string
  title: string | null
  description: string | null
  priority: string | null
  dueDate: string | null
  completed: boolean
  completedDate: string | null
  assignedTo: MPerson | null
}

export type MLead = {
  id: string
  customerId: string | null
  rooftopId: string | null
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  source: string | null
  status: string
  budgetRange: string | null
  timeframe: string | null
  tradeInVehicle: string | null
  notes: string | null
  lostReasonCode: string | null
  interestedVehicle: { id: string; label: string } | null
  assignedTo: MPerson | null
  lastContact: string | null
  createdAt: string
  updatedAt: string
  interactions: MInteraction[]
  tasks: MTask[]
}

export type MVehicle = { id: string; label: string; rooftopId: string | null }

export type MViewer = { id: string; name: string | null; email: string | null; canManageLeads: boolean; canViewAllLeads: boolean }

export type MReference = {
  viewer: MViewer
  rooftops: Array<{ id: string; name: string }>
  vehicles: MVehicle[]
}

export type SyncResponse = {
  apiVersion: number
  serverTime: string
  /** Vacío si no se pidió desde una fecha (sincronización completa). */
  since: string | null
  customers: MCustomer[]
  leads: MLead[]
  /** Todos los ids visibles: lo que falta en el teléfono se borra (fusionados, borrados, sin permiso). */
  customerIds: string[]
  leadIds: string[]
  reference: MReference | null
  /** true si quedó algo sin traer (se vuelve a pedir desde la última fecha). */
  more: boolean
}

export type LeadForm = {
  firstName: string
  lastName: string
  email: string
  phone: string
  source: string
  budgetRange: string
  timeframe: string
  tradeInVehicle: string
  notes: string
  interestedVehicleId: string
}

/** Cambio hecho en el teléfono, guardado hasta que el sistema lo confirma. Se aplica en orden. */
export type MChange =
  | { id: string; at: string; kind: 'customer.contact'; base: string; payload: { customerId: string; firstName: string; lastName: string; primaryEmail: string; primaryPhone: string } }
  | { id: string; at: string; kind: 'lead.create'; payload: LeadForm & { tmpId: string; rooftopId: string } }
  | { id: string; at: string; kind: 'lead.details'; base: string; payload: LeadForm & { leadId: string } }
  | { id: string; at: string; kind: 'lead.status'; payload: { leadId: string; toStatus: string; lostReasonCode?: string; lostReasonDetails?: string } }
  | { id: string; at: string; kind: 'lead.interaction'; payload: { leadId: string; interactionType: string; outcome?: string; notes: string; date?: string; followUpDate?: string } }
  | { id: string; at: string; kind: 'task.create'; payload: { leadId: string; title: string; dueDate?: string; priority?: string } }
  | { id: string; at: string; kind: 'task.complete'; payload: { taskId: string; leadId: string } }

export type MChangeKind = MChange['kind']

export type ChangeResult = {
  id: string
  /** ok: aplicado. rejected: el sistema no lo acepta (mostrar motivo). error: reintentar más tarde. */
  status: 'ok' | 'rejected' | 'error'
  message?: string
  created?: { tmpId: string; leadId: string; customerId: string | null }
}
