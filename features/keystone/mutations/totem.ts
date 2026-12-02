import { randomInt } from 'node:crypto'

import {
  cleanCellphone, cleanDni, cleanTicketDigits, padTicket, randomTicketCode, ticketLetters,
  TOTEM_REASONS, toPublicTotemConfig, type TotemReasonKey,
} from '../../totem/options'
import { runPublicSubmission } from './publicSubmissionPolicy'
import { SubmissionError } from './submissionErrors'
import { optionalText } from './submissionUtils'

// Tótem de bienvenida del salón. La pantalla táctil (/totem) lee la configuración con
// publicTotemConfig y registra cada ingreso con submitTotemVisit. Sin notificaciones ni tareas
// programadas: el personal ve la fila de espera en Panel → Tótem.

const CONFIG_QUERY = TOTEM_REASONS.map((r) => r.field).join(' ') +
  ' active welcomeTitle welcomeSubtitle thankYouMessage allowDni allowPhone allowAnonymous askName askVehicle showTurnNumber idleSeconds' +
  ' ticketType ticketFormat ticketDigits ticketLetters'

async function loadTotemRow(context: any) {
  return context.sudo().query.TotemConfig.findOne({ query: CONFIG_QUERY }).catch(() => null)
}

export async function loadTotemConfig(context: any) {
  return toPublicTotemConfig(await loadTotemRow(context))
}

/** Arma el código de turno según lo elegido en el panel. Corre dentro del bloqueo de turnos. */
async function nextTicket(prisma: any, row: any, reason: TotemReasonKey, since: Date) {
  const type = row?.ticketType === 'number' ? 'number' : 'alphanumeric'
  const format = row?.ticketFormat === 'random' ? 'random' : 'reason-letter'
  const digits = cleanTicketDigits(row?.ticketDigits ?? 3)
  const today = { createdAt: { gte: since } }

  if (type === 'alphanumeric' && format === 'random') {
    const order = (await prisma.totemVisit.count({ where: { ...today, ticketSeries: '*' } })) + 1
    // Aleatorio con crypto: no se puede predecir el siguiente. Se evita repetir uno del día.
    for (let attempt = 0; attempt < 20; attempt++) {
      const code = randomTicketCode(() => randomInt(0, 1_000_000) / 1_000_000)
      const taken = await prisma.totemVisit.count({ where: { ...today, ticketCode: code } })
      if (!taken) return { series: '*', order, code }
    }
    throw new Error('Could not allocate a unique totem ticket code')
  }

  const series = type === 'number' ? '#' : ticketLetters(row?.ticketLetters)[reason]
  const order = (await prisma.totemVisit.count({ where: { ...today, ticketSeries: series } })) + 1
  const code = type === 'number' ? padTicket(order, digits) : `${series}${padTicket(order, digits)}`
  return { series, order, code }
}

export async function publicTotemConfig(_root: unknown, _args: unknown, context: any) {
  return loadTotemConfig(context)
}

/** Inicio del día en Buenos Aires (UTC-3, sin horario de verano). */
function startOfBuenosAiresDay(now = new Date()) {
  const local = new Date(now.getTime() - 3 * 60 * 60 * 1000)
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 3, 0, 0))
}

export async function submitTotemVisit(_root: unknown, { data }: { data: any }, context: any) {
  const row = await loadTotemRow(context)
  const config = toPublicTotemConfig(row)
  if (!config.active) throw new SubmissionError('El tótem está apagado. Acercate a recepción.', 409, 'TOTEM_OFF')

  const identification = String(data.identification || '')
  if (!config.idOptions.includes(identification as any)) throw new SubmissionError('Esa forma de ingreso no está disponible.', 400, 'INVALID_ID')
  const dni = identification === 'dni' ? cleanDni(data.dni) : ''
  const phone = identification === 'phone' ? cleanCellphone(data.phone) : ''
  if (identification === 'dni' && !dni) throw new SubmissionError('El DNI debe tener 7 u 8 números.')
  if (identification === 'phone' && !phone) throw new SubmissionError('Ingresá el celular con código de área, sin 0 ni 15 (10 números).')

  const reasonKey = String(data.reason || '')
  const reason = TOTEM_REASONS.find((r) => r.key === reasonKey)
  if (!reason || !config.reasons.includes(reason.key)) throw new SubmissionError('Elegí un motivo de visita.', 400, 'INVALID_REASON')

  const name = config.askName ? optionalText(data.name, 80, 'Nombre').replace(/\s+/g, ' ') : ''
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
      // Solo se saluda con lo que la persona escribió ahora: la pantalla es pública y no debe
      // revelar datos guardados de otro visitante a partir de un DNI o celular tipeado.
      return { visitId: visit.id, ticketCode: visit.ticketCode, greetingName: name.split(' ')[0] }
    },
  })
}
