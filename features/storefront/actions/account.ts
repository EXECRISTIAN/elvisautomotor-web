'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { resetPassword } from '@/features/dashboard/actions/auth'
import { apiClient } from '../lib/config'
import { captchaProblem } from '@/features/integrations/captcha/server'
import { getAuthHeaders, removeAuthToken, setAuthToken } from '../lib/data/cookies'

export type AccountState = { error: string | null; success?: string }

// A dónde volver después de entrar o registrarse (solo rutas internas del Club).
function nextPath(data: FormData): string | null {
  const next = String(data.get('next') || '')
  return /^\/club(\/[\w\-/]*)?$/.test(next) ? next : null
}

export type CustomerProfile = {
  id: string
  name: string | null
  email: string | null
  phone: string | null
}

export async function getCustomer(): Promise<CustomerProfile | null> {
  try {
    const { authenticatedItem } = await apiClient.request<{ authenticatedItem: CustomerProfile | null }>(
      `query CustomerAccount { authenticatedItem { ... on User { id name email phone } } }`,
      {},
      await getAuthHeaders()
    )
    return authenticatedItem ?? null
  } catch {
    return null
  }
}

async function authenticate(email: string, password: string) {
  const { authenticateUserWithPassword } = await apiClient.request<{
    authenticateUserWithPassword: { sessionToken?: string; message?: string } | null
  }>(
    `mutation CustomerSignin($email: String!, $password: String!) {
      authenticateUserWithPassword(email: $email, password: $password) {
        ... on UserAuthenticationWithPasswordSuccess { sessionToken }
        ... on UserAuthenticationWithPasswordFailure { message }
      }
    }`,
    { email, password }
  )
  return authenticateUserWithPassword?.sessionToken || null
}

export async function signInCustomer(_state: AccountState, data: FormData): Promise<AccountState> {
  const email = String(data.get('email') || '').trim().toLowerCase()
  const password = String(data.get('password') || '')
  if (!email || !password) return { error: 'Ingresa tu email o usuario y la contraseña.' }
  let staff = false
  try {
    const token = await authenticate(email, password)
    if (!token) return { error: 'Usuario o contraseña incorrectos.' }
    await setAuthToken(token)
    // Si entra alguien del personal (por ejemplo, el administrador), va directo al panel.
    const me = await apiClient
      .request<{ authenticatedItem: { role?: { id: string } | null } | null }>(
        `query StaffCheck { authenticatedItem { ... on User { role { id } } } }`,
        {},
        { authorization: `Bearer ${token}` }
      )
      .catch(() => null)
    staff = Boolean(me?.authenticatedItem?.role?.id)
  } catch {
    return { error: 'No pudimos iniciar sesión. Intenta de nuevo.' }
  }
  if (staff) redirect('/dashboard')
  revalidatePath('/account')
  redirect(nextPath(data) ?? '/account')
}

export async function signUpCustomer(_state: AccountState, data: FormData): Promise<AccountState> {
  const name = String(data.get('name') || '').trim()
  const email = String(data.get('email') || '').trim().toLowerCase()
  const password = String(data.get('password') || '')
  if (process.env.DEMO_MODE === 'true') return { error: 'Sitio de demostración: el registro de clientes está desactivado.' }
  if (!name || !email || !password) return { error: 'Ingresa tu nombre, email y contraseña.' }
  const captcha = await captchaProblem()
  if (captcha) return { error: captcha }
  try {
    await apiClient.request(
      `mutation RegisterCustomer($name: String!, $email: String!, $password: String!) {
        registerCustomerAccount(name: $name, email: $email, password: $password) { id }
      }`,
      { name, email, password }
    )
  } catch {
    return { error: 'No pudimos crear la cuenta. Si ya tienes una, inicia sesión.' }
  }
  try {
    const token = await authenticate(email, password)
    if (!token) return { error: 'Cuenta creada. Inicia sesión para continuar.' }
    await setAuthToken(token)
  } catch {
    return { error: 'Cuenta creada. Inicia sesión para continuar.' }
  }
  revalidatePath('/account')
  redirect(nextPath(data) ?? '/account')
}

export async function signOutCustomer() {
  await removeAuthToken()
  revalidatePath('/account')
  redirect('/account')
}

export async function resetCustomerPassword(_state: AccountState, data: FormData): Promise<AccountState> {
  const result = await resetPassword({ message: null, success: null, formData: { email: '' } }, data, data.get('token') ? 'reset' : 'request')
  return { error: 'message' in result ? result.message ?? null : null, success: 'success' in result ? result.success ?? undefined : undefined }
}

async function updateCustomer(data: Record<string, string>, failure: string): Promise<AccountState> {
  const customer = await getCustomer()
  if (!customer) return { error: 'Inicia sesión para actualizar tu perfil.' }
  try {
    await apiClient.request(
      `mutation UpdateCustomer($id: ID!, $data: UserUpdateInput!) {
        updateUser(where: { id: $id }, data: $data) { id }
      }`,
      { id: customer.id, data },
      await getAuthHeaders()
    )
  } catch {
    return { error: failure }
  }
  revalidatePath('/account', 'layout')
  return { error: null, success: 'Guardado' }
}

export async function updateCustomerName(_state: AccountState, data: FormData): Promise<AccountState> {
  const name = String(data.get('name') || '').trim()
  if (!name) return { error: 'Ingresa tu nombre.' }
  return updateCustomer({ name }, 'No pudimos actualizar tu nombre.')
}

export async function updateCustomerEmail(_state: AccountState, data: FormData): Promise<AccountState> {
  const email = String(data.get('email') || '').trim().toLowerCase()
  if (!email) return { error: 'Ingresa tu email.' }
  return updateCustomer({ email }, 'Unable to update your email. It may already be in use.')
}

export async function updateCustomerPhone(_state: AccountState, data: FormData): Promise<AccountState> {
  const phone = String(data.get('phone') || '').trim()
  return updateCustomer({ phone }, 'No pudimos actualizar tu teléfono.')
}

export async function updateCustomerPassword(_state: AccountState, data: FormData): Promise<AccountState> {
  const password = String(data.get('password') || '')
  const confirmPassword = String(data.get('confirmPassword') || '')
  if (!password) return { error: 'Ingresa una nueva contraseña.' }
  if (password !== confirmPassword) return { error: 'Las contraseñas no coinciden.' }
  return updateCustomer({ password }, 'No pudimos actualizar tu contraseña.')
}
