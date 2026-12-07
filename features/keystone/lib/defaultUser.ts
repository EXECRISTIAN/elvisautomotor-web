import type { KeystoneContext } from '@keystone-6/core/types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyContext = KeystoneContext<any>

/**
 * Usuario de fábrica: si todavía no hay ningún usuario, se crea el administrador "123" con contraseña "123".
 * Si ya existe algún usuario no hace nada. Cambiar esa contraseña apenas el sistema se publique en internet.
 */
export async function ensureDefaultUser(context: AnyContext, adminRole: Record<string, unknown>) {
  const sudo = context.sudo()
  if ((await sudo.db.User.count()) > 0) return
  await sudo.db.User.createOne({ data: { name: 'Administrador', email: '123', password: '123', role: { create: adminRole } } })
  console.log('Usuario de fábrica creado: 123 / 123')
}
