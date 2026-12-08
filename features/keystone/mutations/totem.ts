import { randomInt } from 'node:crypto'

import {
  buildTicketCode, cleanCellphone, TOTEM_DEFAULTS, cleanDni, ticketSeries, ticketSettingsFrom,
  TOTEM_REASONS, TOTEM_TICKET_FORMATS, toPublicTotemConfig, type TotemReasonKey,
} from '../../totem/options'
import { renderAnnouncement } from '../../totem/announce'
import { cleanCallSound } from '../../totem/sounds'
import { resolveCustomerInTransaction } from './customerIdentity'
import { announceVars, screenText, totemSetting } from './totemCall'
import { runPublicSubmission } from './publicSubmissionPolicy'
import { SubmissionError } from './submissionErrors'
import { optionalText } from './submissionUtils'

// Tótem de bienvenida de la agencia. La pantalla táctil (/totem) lee la configuración con
// publicTotemConfig y registra cada ingreso con submitTotemVisit. Sin notificaciones ni tareas
// programadas: el personal ve la fila de espera en Panel → Tótem.

const CONFIG_QUERY = TOTEM_REASONS.map((r) => r.field).join(' ') +
  ' active createLead registration askSurname boardSurname welcomeTitle welcomeSubtitle thankYouMessage allowDni allowPhone allowAnonymous askName askVehicle showTurnNumber idleSeconds' +
  ' ticketType ticketFormat ticketDigits ticketSeparator ticketLetters ticketPrefixes' +
  ' boardActive boardTitle boardShowNames boardShowAdvisor boardSound boardRecentMinutes' +
  ' locationsEnabled learnRoutes showDirections screenTemplate voiceTemplate callSound callSoundUrl callVolume callRepeat' +
  ' voiceMode voiceTextMode voiceAiInstructions ttsProvider ttsBaseURL ttsModel ttsVoice ttsRegion'

export async function loadTotemRow(context: any) {
  return context.sudo().query.TotemConfig.findOne({ query: CONFIG_QUERY }).catch(() => null)
}

export async function loadTotemConfig(context: any) {
  return toPublicTotemConfig(await loadTotemRow(context))
}

/** Arma el código de turno según lo elegido en el panel. Corre dentro del bloqueo de turnos. */
async function nextTicket(prisma: any, row: any, reason: TotemReasonKey, since: Date) {
  const settings = ticketSettingsFrom(row)
  const series = ticketSeries(settings, reason)
  const today = { createdAt: { gte: since } }
  const order = (await prisma.totemVisit.count({ where: { ...today, ticketSeries: series } })) + 1
  const secure = TOTEM_TICKET_FORMATS.find((f) => f.value === settings.format)?.secure
  // Aleatorio con crypto: no se puede predecir el siguiente.
  const random = () => randomInt(0, 1_000_000) / 1_000_000
  if (!secure) return { series, order, code: buildTicketCode(settings, reason, order, random) }

  // Los aleatorios no se repiten en el día; si un formato corto se llena, se agrega un dígito.
  for (let extra = 0; extra <= 3; extra++) {
    const widened = { ...settings, digits: settings.digits + extra }
    for (let attempt = 0; attempt < 25; attempt++) {
      const code = buildTicketCode(widened, reason, order, random)
      const taken = await prisma.totemVisit.count({ where: { ...today, ticketCode: code } })
      if (!taken) return { series, order, code }
    }
  }
  throw new Error('Could not allocate a unique totem ticket code')
}

export async function publicTotemConfig(_root: unknown, _args: unknown, context: any) {
  return loadTotemConfig(context)
}

/** Inicio del día en Buenos Aires (UTC-3, sin horario de verano). */
export function startOfBuenosAiresDay(now = new Date()) {
  const local = new Date(now.getTime() - 3 * 60 * 60 * 1000)
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 3, 0, 0))
}

export async function submitTotemVisit(_root: unknown, { data }: { data: any }, context: any) {
  const row = await loadTotemRow(context)
  const config = toPublicTotemConfig(row)
  if (!config.active) throw new SubmissionError('El tótem está apagado. Acercate a recepción.', 409, 'TOTEM_OFF')

  const identification = String(data.identification || '')
  if (!config.idOptions.includes(identification as any)) throw new SubmissionError('Esa forma de ingreso no está disponible.', 400, 'INVALID_ID')
  const full = Boolean(config.fullRegistration)
  const dni = identification === 'dni' ? cleanDni(data.dni) : ''
  // Registro completo: con el DNI llega también el celular (obligatorio).
  const phone = identification === 'phone' || (full && identification === 'dni') ? cleanCellphone(data.phone) : ''
  if (full && (!dni || !phone)) throw new SubmissionError('Completá DNI y celular (10 números, sin 0 ni 15).')
  if (identification === 'dni' && !dni) throw new SubmissionError('El DNI debe tener 7 u 8 números.')
  if (identification === 'phone' && !phone) throw new SubmissionError('Ingresá el celular con código de área, sin 0 ni 15 (10 números).')

  const reasonKey = String(data.reason || '')
  const reason = TOTEM_REASONS.find((r) => r.key === reasonKey)
  if (!reason || !config.reasons.includes(reason.key)) throw new SubmissionError('Elegí un motivo de visita.', 400, 'INVALID_REASON')

  if (full && !String(data.name || '').trim()) throw new SubmissionError('Escribí tu nombre.')
  const name = config.askName || full ? optionalText(data.name, 80, 'Nombre').replace(/\s+/g, ' ') : ''
  const vehicleDetail = config.askVehicle && reason.asksVehicle ? optionalText(data.vehicleDetail, 120, 'Auto').replace(/\s+/g, ' ') : ''

  return runPublicSubmission({
    context,
    workflow: 'totem',
    rooftopSlug: data.rooftopSlug,
    idempotencyKey: data.idempotencyKey,
    requestEvidence: { identification, dni, phone, name, reason: reason.key, vehicleDetail },
    aggregateType: 'TotemVisit',
    aggregateId: (result) => String(result.visitId),
    handler: async (tx, { rooftopId }) => {
      const prisma = tx.sudo().prisma
      // Un solo número de turno por ingreso aunque dos personas toquen a la vez.
      await prisma.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('totem-turn', 0))`
      const ticket = await nextTicket(prisma, row, reason.key, startOfBuenosAiresDay())

      const sameVisitor = dni ? { dni } : phone ? { phone } : null
      const previousVisits = sameVisitor ? await prisma.totemVisit.count({ where: sameVisitor }) : 0
      const lastVisit = sameVisitor
        ? await prisma.totemVisit.findFirst({ where: { ...sameVisitor, NOT: { name: '' } }, orderBy: { createdAt: 'desc' }, select: { name: true, customerId: true } })
        : null
      const customer = phone
        ? await prisma.customer.findFirst({
            where: { rooftopId, status: 'active', normalizedPhone: { endsWith: phone } },
            orderBy: { updatedAt: 'desc' },
            select: { id: true, firstName: true },
          })
        : null
      const customerId = customer?.id || lastVisit?.customerId || null
      const knownName = name || lastVisit?.name || ''

      const visit = await prisma.totemVisit.create({
        data: {
          ticketCode: ticket.code,
          ticketSeries: ticket.series,
          turnNumber: ticket.order,
          identification,
          dni,
          phone,
          name: knownName,
          reason: reason.key,
          vehicleDetail,
          previousVisits,
          status: 'waiting',
          ...(customerId ? { customer: { connect: { id: customerId } } } : {}),
        },
        select: { id: true, ticketCode: true },
      })
      // Con celular, la visita queda como consulta en el CRM para que el vendedor la siga.
      const leadId = phone && row?.createLead !== false
        ? await createTotemLead(tx, { rooftopId, visitId: visit.id, customerId: customer?.id || null, phone, name: knownName, reasonKey: reason.key, reasonLabel: reason.label, vehicleDetail, ticketCode: visit.ticketCode, previousVisits })
        : null
      // Solo se saluda con lo que la persona escribió ahora: la pantalla es pública y no debe
      // revelar datos guardados de otro visitante a partir de un DNI o celular tipeado.
      return { visitId: visit.id, leadId, ticketCode: visit.ticketCode, greetingName: name.split(' ')[0] }
    },
  })
}

const LEAD_TIMEFRAME: Partial<Record<TotemReasonKey, string>> = { 'buy-new': 'immediately', 'buy-used': 'immediately', 'plan-canje': 'immediately', financing: 'this-week' }

async function createTotemLead(tx: any, input: {
  rooftopId: string; visitId: string; customerId: string | null; phone: string; name: string
  reasonKey: TotemReasonKey; reasonLabel: string; vehicleDetail: string; ticketCode: string; previousVisits: number
}) {
  const [first, ...rest] = input.name.split(' ').filter(Boolean)
  const firstName = first || 'Visitante'
  const lastName = rest.join(' ') || '(tótem)'
  const customerId = input.customerId || (await resolveCustomerInTransaction(tx, {
    rooftopId: input.rooftopId, firstName, lastName, email: '', phone: input.phone,
  })).customer.id
  const reasonKey = input.reasonKey
  const lead = await tx.sudo().query.Lead.createOne({
    data: {
      rooftop: { connect: { id: input.rooftopId } },
      customer: { connect: { id: customerId } },
      firstName,
      lastName,
      email: '',
      phone: input.phone,
      source: 'walk-in',
      status: 'new',
      ...(LEAD_TIMEFRAME[reasonKey] ? { timeframe: LEAD_TIMEFRAME[reasonKey] } : {}),
      notes: [
        `Llegó a la agencia y se registró en el tótem (código ${input.ticketCode}).`,
        `Motivo: ${input.reasonLabel.replace(/\u00a0/g, ' ')}.`,
        input.vehicleDetail ? `Auto que trae: ${input.vehicleDetail}.` : '',
        input.previousVisits ? `Visitas anteriores por el tótem: ${input.previousVisits}.` : 'Primera visita por el tótem.',
      ].filter(Boolean).join('\n'),
    },
    query: 'id',
  })
  await tx.sudo().prisma.totemVisit.update({ where: { id: input.visitId }, data: { lead: { connect: { id: lead.id } } } })
  return String(lead.id)
}

/**
 * Pantalla de turnos para TV. Pública (se ve en la sala), así que solo devuelve códigos, motivo, lugar
 * y, si el administrador lo activa, nombre corto ("Marta G.") y el nombre del asesor. Nunca DNI ni celular.
 */
export async function publicTotemBoard(_root: unknown, _args: unknown, context: any) {
  const row = await loadTotemRow(context)
  const pick = <K extends keyof typeof TOTEM_DEFAULTS>(field: K) => totemSetting(row, field)
  const active = Boolean(pick('boardActive'))
  const recentMinutes = Math.min(120, Math.max(5, Number(pick('boardRecentMinutes')) || 20))
  const voiceMode = String(pick('voiceMode'))
  const now = new Date()
  const base = {
    active,
    title: String(pick('boardTitle')),
    sound: Boolean(pick('boardSound')),
    callSound: cleanCallSound(pick('callSound')),
    callSoundUrl: /^https:\/\//i.test(String(row?.callSoundUrl || '')) ? String(row?.callSoundUrl) : '',
    callVolume: Math.min(100, Math.max(5, Number(pick('callVolume')) || 80)),
    callRepeat: Math.min(3, Math.max(1, Number(pick('callRepeat')) || 1)),
    voiceMode,
    now,
  }
  if (!active) return { ...base, called: [], waiting: [], waitingCount: 0 }

  const prisma = context.sudo().prisma
  const since = startOfBuenosAiresDay(now)
  const select = {
    id: true, ticketCode: true, turnNumber: true, name: true, reason: true, status: true, calledAt: true,
    announcementText: true, announcementAudioKey: true,
    attendedBy: { select: { name: true } },
    location: { select: { name: true, directions: true, showDirections: true, callSound: true } },
  }
  const [called, waiting, waitingCount] = await Promise.all([
    prisma.totemVisit.findMany({
      where: { createdAt: { gte: since }, status: { in: ['attending', 'done'] }, calledAt: { gte: new Date(now.getTime() - recentMinutes * 60_000) } },
      orderBy: { calledAt: 'desc' },
      take: 12,
      select,
    }),
    prisma.totemVisit.findMany({ where: { createdAt: { gte: since }, status: 'waiting' }, orderBy: { createdAt: 'asc' }, take: 24, select }),
    prisma.totemVisit.count({ where: { createdAt: { gte: since }, status: 'waiting' } }),
  ])
  const entry = (v: any) => {
    const { screen, voice } = announceVars(row, v)
    return {
      id: v.id,
      code: screen.codigo || '',
      label: screen.nombre || '',
      reasonLabel: screen.motivo || '',
      advisor: screen.asesor || '',
      location: screen.lugar || '',
      directions: screen.indicaciones || '',
      screenText: screenText(row, screen),
      announcement: voiceMode === 'off' ? '' : v.announcementText || renderAnnouncement(String(pick('voiceTemplate')), voice),
      audioUrl: voiceMode === 'ai' && v.announcementAudioKey ? `/api/totem/audio/${v.announcementAudioKey}` : '',
      callSound: v.location?.callSound && v.location.callSound !== 'default' ? cleanCallSound(v.location.callSound) : '',
      calledAt: v.calledAt ?? null,
      status: v.status,
    }
  }
  return { ...base, called: called.map(entry), waiting: waiting.map(entry), waitingCount }
}
