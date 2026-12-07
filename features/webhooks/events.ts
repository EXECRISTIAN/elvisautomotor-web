import { TOTEM_REASONS, TOTEM_STATUS_LABELS } from '../totem/options'
import { emitWebhookEvent } from './deliver'

// Arma los datos de cada evento a partir de la base, ya confirmado el cambio.

const SOURCE_LABELS: Record<string, string> = {
  website: 'Web', 'walk-in': 'Agencia', phone: 'Teléfono', referral: 'Referido', ad: 'Publicidad', social: 'Redes sociales', 'third-party': 'Portal', other: 'Otro',
}

export async function leadWebhookData(context: any, leadId: string) {
  const lead = await context.sudo().prisma.lead.findUnique({
    where: { id: leadId },
    select: {
      id: true, createdAt: true, firstName: true, lastName: true, email: true, phone: true,
      source: true, status: true, timeframe: true, notes: true, customerId: true, interestedVehicleId: true,
    },
  })
  if (!lead) return null
  return { ...lead, createdAt: lead.createdAt?.toISOString?.() ?? lead.createdAt, sourceLabel: SOURCE_LABELS[lead.source] ?? lead.source }
}

export async function totemVisitWebhookData(context: any, visitId: string) {
  const visit = await context.sudo().prisma.totemVisit.findUnique({
    where: { id: visitId },
    select: {
      id: true, createdAt: true, ticketCode: true, identification: true, phone: true, name: true, reason: true,
      vehicleDetail: true, previousVisits: true, status: true, attendedAt: true, leadId: true, customerId: true,
      attendedBy: { select: { name: true } },
    },
  })
  if (!visit) return null
  const { attendedBy, ...rest } = visit
  return {
    ...rest,
    createdAt: visit.createdAt?.toISOString?.() ?? visit.createdAt,
    attendedAt: visit.attendedAt?.toISOString?.() ?? null,
    reasonLabel: (TOTEM_REASONS.find((r) => r.key === visit.reason)?.label ?? visit.reason).replace(/ /g, ' '),
    statusLabel: (TOTEM_STATUS_LABELS as Record<string, string>)[visit.status] ?? visit.status,
    attendedBy: attendedBy?.name ?? null,
  }
}

/** Después de una carga pública confirmada: nueva consulta y, si vino del tótem, la visita. */
export async function emitSubmissionWebhooks(context: any, workflow: string, result: Record<string, any>, startedAt: Date) {
  if (result.leadId) {
    const lead = await leadWebhookData(context, String(result.leadId))
    // Algunas cargas reutilizan una consulta abierta: solo se avisa si es nueva.
    if (lead && new Date(lead.createdAt) >= startedAt) emitWebhookEvent(context, 'lead.created', { ...lead, workflow })
  }
  if (workflow === 'totem' && result.visitId) {
    const visit = await totemVisitWebhookData(context, String(result.visitId))
    if (visit) emitWebhookEvent(context, 'totem.visit.created', visit)
  }
}

export async function emitTotemVisitUpdated(context: any, visitId: string) {
  const visit = await totemVisitWebhookData(context, visitId)
  if (visit) emitWebhookEvent(context, 'totem.visit.updated', visit)
}
