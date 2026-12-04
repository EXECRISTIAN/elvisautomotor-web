/**
 * Motor de sincronización de la app del celular. Corre solo mientras la app está abierta (sin tareas
 * en segundo plano): al abrirla, al volver la conexión, al volver a la app y cada pocos minutos.
 *
 * 1. Envía en orden los cambios hechos en el teléfono (cada uno con su clave de idempotencia).
 * 2. Trae del sistema solo lo que cambió desde la última vez y borra lo que ya no existe.
 */
import { DEFAULT_UPDATE_POLICY, inWindow, normalizePolicy, type UpdatePolicy } from '@/features/updates/policy'

import * as db from './db'
import type { ChangeResult, MChange, MCustomer, MLead, MReference, SyncResponse } from './types'

export type MovilSettings = {
  theme: 'system' | 'light' | 'dark'
  scope: 'mine' | 'all'
  textSize: 'normal' | 'large'
  autoSync: boolean
  syncEveryMin: number
  /** Sincronizar sola solo dentro de un horario (lo que se carga a mano se envía siempre). */
  syncWindow: boolean
  syncFrom: string
  syncTo: string
  /** Actualizaciones de la app. */
  updates: UpdatePolicy
}

export const DEFAULT_SETTINGS: MovilSettings = {
  theme: 'system', scope: 'mine', textSize: 'normal', autoSync: true, syncEveryMin: 2,
  syncWindow: false, syncFrom: '08:00', syncTo: '21:00', updates: DEFAULT_UPDATE_POLICY,
}

const fixSettings = (s: Partial<MovilSettings>): MovilSettings => ({ ...DEFAULT_SETTINGS, ...s, updates: normalizePolicy(s.updates) })

/** ¿Puede sincronizar sola ahora? */
export const autoSyncAllowed = (s: MovilSettings) => s.autoSync && (!s.syncWindow || inWindow(s.syncFrom, s.syncTo))

export type MovilState = {
  ready: boolean
  online: boolean
  syncing: boolean
  needsLogin: boolean
  lastSyncAt: string | null
  error: string
  customers: MCustomer[]
  leads: MLead[]
  changes: db.StoredChange[]
  reference: MReference | null
  settings: MovilSettings
  /** Consultas creadas sin conexión que el sistema ya guardó: id temporal → ids definitivos. */
  renamed: Record<string, { leadId: string; customerId: string | null }>
}

const MAX_ATTEMPTS = 8
const OVERLAP_MS = 2 * 60_000

let state: MovilState = {
  ready: false, online: true, syncing: false, needsLogin: false, lastSyncAt: null, error: '',
  customers: [], leads: [], changes: [], reference: null, settings: DEFAULT_SETTINGS, renamed: {},
}
const listeners = new Set<() => void>()

function set(patch: Partial<MovilState>) {
  state = { ...state, ...patch }
  for (const l of listeners) l()
}

export const movilStore = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
  get: () => state,
}

async function reload() {
  const [customers, leads, changes] = await Promise.all([db.getAll<MCustomer>('customers'), db.getAll<MLead>('leads'), db.getChanges()])
  set({ customers, leads, changes })
}

const api = (path: string, init?: RequestInit) =>
  fetch(`/api/movil/${path}`, { ...init, credentials: 'same-origin', cache: 'no-store', headers: { 'content-type': 'application/json', 'x-elvis-movil': '1', ...(init?.headers || {}) } })

/* ------------------------------------------------------------------ inicio */

let started = false
let timer = 0

export async function startMovil() {
  if (started) return
  started = true
  const [settings, reference, lastSyncAt] = await Promise.all([
    db.getMeta<MovilSettings>('settings', DEFAULT_SETTINGS),
    db.getMeta<MReference | null>('reference', null),
    db.getMeta<string | null>('lastSyncAt', null),
  ])
  set({ settings: fixSettings(settings), reference, lastSyncAt, online: navigator.onLine })
  await reload()
  set({ ready: true })
  // Pedir al navegador que no borre los datos guardados si le falta espacio.
  try { await navigator.storage?.persist?.() } catch { /* opcional */ }
  window.addEventListener('online', () => { set({ online: true }); if (autoSyncAllowed(state.settings) || pendingCount()) void syncNow() })
  window.addEventListener('offline', () => set({ online: false }))
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (autoSyncAllowed(state.settings) || pendingCount())) void syncNow() })
  schedule()
  if (autoSyncAllowed(state.settings) || pendingCount() || !state.lastSyncAt) void syncNow()
}

const pendingCount = () => state.changes.filter((c) => c.state === 'pending').length

function schedule() {
  window.clearInterval(timer)
  const every = Math.max(1, state.settings.syncEveryMin) * 60_000
  if (state.settings.autoSync) timer = window.setInterval(() => { if (document.visibilityState === 'visible' && (autoSyncAllowed(state.settings) || pendingCount())) void syncNow() }, every)
}

export async function saveSettings(patch: Partial<MovilSettings>) {
  const settings = fixSettings({ ...state.settings, ...patch })
  set({ settings })
  await db.setMeta('settings', settings)
  schedule()
}

/* ------------------------------------------------------------------ cambios */

export function newId(prefix = '') {
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  return prefix + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Un cambio todavía sin id ni fecha (se reparte sobre cada tipo de cambio). */
export type NewChange = MChange extends infer C ? (C extends MChange ? Omit<C, 'id' | 'at'> : never) : never

/** Guarda un cambio: se ve al instante en el teléfono y se envía cuando hay conexión. */
export async function queue(change: NewChange, local?: { customer?: MCustomer; lead?: MLead }) {
  const full = { ...change, id: newId(), at: new Date().toISOString() } as MChange
  await db.addChange(full)
  if (local?.customer) await db.putRecord('customers', local.customer)
  if (local?.lead) await db.putRecord('leads', local.lead)
  await reload()
  window.setTimeout(() => { void syncNow() }, 300)
}

export async function discardChange(seq: number) {
  await db.removeChange(seq)
  await reload()
  void syncNow(true)
}

export async function retryChange(change: db.StoredChange) {
  await db.putChange({ ...(await stored(change)), state: 'pending', attempts: 0, message: undefined })
  await reload()
  void syncNow()
}

/** Reescribe los cambios que apuntan a una consulta creada sin conexión con el id que le dio el sistema. */
async function remapTmp(tmpId: string, leadId: string) {
  for (const c of await db.getChanges()) {
    const p = c.payload as Record<string, unknown>
    if (p.leadId === tmpId) await db.putChange({ ...c, payload: { ...p, leadId } } as db.StoredChange)
  }
  await db.deleteRecord('leads', tmpId)
}

/** Lo que quedó sin enviar sobre el mismo registro se compara contra su versión nueva (la cambiamos nosotros). */
async function markRefresh(sent: MChange) {
  const p = sent.payload as Record<string, unknown>
  const ids = [p.leadId, p.customerId].filter((v): v is string => typeof v === 'string')
  for (const c of await db.getChanges()) {
    if (!('base' in c)) continue
    const q = c.payload as Record<string, unknown>
    if (ids.includes(q.leadId as string) || ids.includes(q.customerId as string)) await db.putChange({ ...c, base: 'refresh' } as db.StoredChange)
  }
}

/** La versión guardada del cambio (puede tener la base marcada como "refresh" en esta misma vuelta). */
async function stored(change: db.StoredChange) {
  return (await db.getChanges()).find((c) => c.seq === change.seq) || change
}

async function push(): Promise<'done' | 'offline' | 'login'> {
  const pending = (await db.getChanges()).filter((c) => c.state === 'pending')
  if (!pending.length) return 'done'
  const send = pending.map((c) => { const change: Record<string, unknown> = { ...c }; for (const k of ['seq', 'attempts', 'state', 'message']) delete change[k]; return change as MChange })
  let response: Response
  try {
    response = await api('cambios', { method: 'POST', body: JSON.stringify({ changes: send }) })
  } catch {
    return 'offline'
  }
  if (response.status === 401) return 'login'
  if (!response.ok) return 'offline'
  const { results } = (await response.json()) as { results: ChangeResult[] }
  const byId = new Map(results.map((r) => [r.id, r]))
  for (const change of pending) {
    const r = byId.get(change.id)
    if (!r) continue // no se llegó a enviar (cortó antes uno anterior)
    if (r.status === 'ok') {
      await db.removeChange(change.seq!)
      if (r.created) {
        await remapTmp(r.created.tmpId, r.created.leadId)
        set({ renamed: { ...state.renamed, [r.created.tmpId]: { leadId: r.created.leadId, customerId: r.created.customerId } } })
      }
      await markRefresh(change)
    } else if (r.status === 'rejected') {
      await db.putChange({ ...(await stored(change)), state: 'rejected', message: r.message })
    } else {
      const attempts = change.attempts + 1
      await db.putChange({ ...(await stored(change)), attempts, ...(attempts >= MAX_ATTEMPTS ? { state: 'rejected' as const, message: 'No se pudo enviar después de varios intentos.' } : {}) })
      return 'offline'
    }
  }
  return 'done'
}

async function pull(): Promise<'done' | 'offline' | 'login'> {
  let since = await db.getMeta<string | null>('since', null)
  const refAt = await db.getMeta<number>('referenceAt', 0)
  const wantRef = !since || Date.now() - refAt > 6 * 3600_000
  for (let round = 0; round < 10; round++) {
    let response: Response
    try {
      response = await api(`sync?${new URLSearchParams({ ...(since ? { since } : {}), ...(wantRef && round === 0 ? { ref: '1' } : {}) })}`)
    } catch {
      return 'offline'
    }
    if (response.status === 401) return 'login'
    if (!response.ok) return 'offline'
    const data = (await response.json()) as SyncResponse
    await db.applySync(data.customers, data.leads, new Set(data.customerIds), new Set(data.leadIds))
    if (data.reference) { await db.setMeta('reference', data.reference); await db.setMeta('referenceAt', Date.now()); set({ reference: data.reference }) }
    const last = [...data.customers, ...data.leads].map((r) => r.updatedAt).sort().pop()
    since = data.more && last ? last : new Date(Date.parse(data.serverTime) - OVERLAP_MS).toISOString()
    await db.setMeta('since', since)
    if (!data.more) break
  }
  const now = new Date().toISOString()
  await db.setMeta('lastSyncAt', now)
  set({ lastSyncAt: now })
  return 'done'
}

let running: Promise<void> | null = null
let again = false

/** Envía los cambios y trae lo nuevo. Si ya está corriendo, vuelve a correr al terminar. */
export function syncNow(force = false): Promise<void> {
  if (running) { again = true; return running }
  running = (async () => {
    if (!navigator.onLine && !force) { set({ online: false }); return }
    set({ syncing: true, error: '' })
    try {
      const pushed = await push()
      if (pushed === 'login') { set({ needsLogin: true }); return }
      if (pushed === 'offline') { set({ error: 'Sin conexión con el sistema. Los cambios quedan guardados y se envían solos.' }); return }
      // Con cambios sin enviar no se trae nada: lo del sistema taparía lo hecho en el teléfono.
      const pulled = await pull()
      if (pulled === 'login') set({ needsLogin: true })
      else if (pulled === 'offline') set({ error: 'Sin conexión con el sistema. Se muestran los datos guardados en el teléfono.' })
      else set({ needsLogin: false, online: true })
    } finally {
      await reload()
      set({ syncing: false })
    }
  })().finally(() => {
    running = null
    if (again) { again = false; void syncNow() }
  })
  return running
}

/* ------------------------------------------------------------------ sesión */

export async function login(email: string, password: string) {
  const response = await api('ingresar', { method: 'POST', body: JSON.stringify({ email, password }) })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(body.error || 'No se pudo ingresar.')
  // Otro usuario en el mismo teléfono: no se mezclan los datos.
  const previous = state.reference?.viewer.id
  if (previous && previous !== body.viewer.id) { await db.wipe(true); set({ reference: null, lastSyncAt: null }) }
  set({ needsLogin: false })
  await syncNow(true)
}

export async function logout(keepData: boolean) {
  await api('salir', { method: 'POST' }).catch(() => null)
  if (!keepData) { await db.wipe(true); set({ reference: null, lastSyncAt: null }); await reload() }
  set({ needsLogin: true })
}

export async function wipeLocal() {
  await db.wipe(true)
  set({ reference: null, lastSyncAt: null })
  await reload()
  await syncNow(true)
}
