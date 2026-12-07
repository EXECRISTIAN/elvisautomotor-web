import { requestingAccountId } from './customerAccount'

// El Club de la Corona: estado de la membresía del usuario que está navegando.
// La membresía se guarda en User.clubMemberUntil. En producción la activa/renueva/suspende el
// webhook de Mercado Pago (Etapa 2, features/webhooks); mientras tanto existe un alta de PRUEBA.

const DAY = 24 * 60 * 60 * 1000

export async function clubMembershipStatus(_root: unknown, _args: unknown, context: any) {
  const id = requestingAccountId(context)
  if (!id) return { signedIn: false, member: false, memberUntil: null, name: null }
  const user = await context.sudo().db.User.findOne({ where: { id } })
  const until: Date | null = user?.clubMemberUntil ? new Date(user.clubMemberUntil) : null
  return {
    signedIn: true,
    member: Boolean(until && until.getTime() > Date.now()),
    memberUntil: until ? until.toISOString() : null,
    name: user?.name ?? null,
  }
}

// Alta de prueba (sin cobro): 30 días de membresía. Se apaga con CLUB_ALTA_PRUEBA=false
// cuando esté el pago real con Mercado Pago.
export async function activateClubTrialMembership(_root: unknown, _args: unknown, context: any) {
  if (process.env.CLUB_ALTA_PRUEBA === 'false') throw new Error('El alta de prueba está desactivada.')
  const id = requestingAccountId(context)
  if (!id) throw new Error('Inicia sesión para continuar.')
  const until = new Date(Date.now() + 30 * DAY)
  await context.sudo().db.User.updateOne({ where: { id }, data: { clubMemberUntil: until } })
  return clubMembershipStatus(_root, _args, context)
}
