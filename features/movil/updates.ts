/**
 * Actualizaciones de la app del celular según lo configurado en Ajustes. Corre solo con la app abierta:
 * cada minuto mira si toca buscar (cada N horas), descarga la versión nueva en segundo plano y la instala
 * apenas está lista o dentro de la franja horaria elegida (y nunca con un formulario abierto).
 */
import { checkDue, installAllowed, normalizePolicy, type UpdatePolicy } from '@/features/updates/policy'

import * as db from './db'
import { MOVIL_API_VERSION } from './types'

export type UpdateState = {
  supported: boolean
  running: string
  /** Versión descargada esperando para instalarse. */
  next: string | null
  busy: '' | 'checking' | 'downloading' | 'installing'
  lastCheck: number
  message: string
}

let state: UpdateState = { supported: false, running: '', next: null, busy: '', lastCheck: 0, message: '' }
const listeners = new Set<() => void>()
const set = (patch: Partial<UpdateState>) => { state = { ...state, ...patch }; for (const l of listeners) l() }

export const updateStore = {
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } },
  get: () => state,
}

let policy: UpdatePolicy = normalizePolicy(null)
let blocked = () => false
let started = false

async function sw<T = Record<string, unknown>>(msg: Record<string, unknown>): Promise<T> {
  const reg = await navigator.serviceWorker.ready
  const target = reg.active
  if (!target) throw new Error('La app todavía se está guardando en el teléfono.')
  return new Promise<T>((resolve, reject) => {
    const ch = new MessageChannel()
    const timer = window.setTimeout(() => reject(new Error('Tardó demasiado.')), 120_000)
    ch.port1.onmessage = (e) => {
      window.clearTimeout(timer)
      const data = e.data as T & { error?: string }
      if (data && data.error) reject(new Error(data.error))
      else resolve(data)
    }
    target.postMessage(msg, [ch.port2])
  })
}

export function setUpdatePolicy(p: UpdatePolicy) { policy = normalizePolicy(p) }

/** Busca una versión nueva y, si la hay, la descarga. No la instala. */
export async function checkForUpdate(manual = false): Promise<void> {
  if (!state.supported || state.busy) return
  set({ busy: 'checking', message: '' })
  try {
    const res = await fetch('/api/movil/version', { cache: 'no-store' })
    if (!res.ok) throw new Error('El sistema no respondió.')
    const { build, apiVersion } = (await res.json()) as { build: string; apiVersion?: number }
    const now = Date.now()
    await db.setMeta('updateLastCheck', now)
    set({ lastCheck: now })
    if (build === state.running) {
      set({ busy: '', next: null, message: manual ? 'Ya tenés la última versión.' : '' })
      return
    }
    set({ busy: 'downloading' })
    const r = await sw<{ state: string; next?: string }>({ type: 'download' })
    const next = r.state === 'ready' ? r.next || build : null
    set({ busy: '', next, message: next ? 'Versión nueva descargada.' : manual ? 'Ya tenés la última versión.' : '' })
    // Una versión nueva del sistema que ya no entiende a esta app: se instala sin esperar.
    if (next && apiVersion != null && apiVersion !== MOVIL_API_VERSION && !blocked()) await installUpdate()
  } catch (e) {
    set({ busy: '', message: manual ? `No se pudo buscar: ${e instanceof Error ? e.message : e}` : '' })
  }
}

/** Instala la versión descargada y recarga la app. */
export async function installUpdate() {
  if (!state.next) return
  set({ busy: 'installing' })
  try {
    const r = await sw<{ state: string }>({ type: 'apply' })
    if (r.state === 'applied') { window.location.reload(); return }
    set({ busy: '', next: null })
  } catch (e) {
    set({ busy: '', message: `No se pudo instalar: ${e instanceof Error ? e.message : e}` })
  }
}

async function tick() {
  if (document.visibilityState !== 'visible' || !navigator.onLine && !state.next) return
  if (state.next) {
    if (policy.auto && installAllowed(policy) && !blocked()) await installUpdate()
    return
  }
  if (navigator.onLine && checkDue(policy, state.lastCheck)) await checkForUpdate()
}

export async function startUpdates(running: string, initial: UpdatePolicy, isBlocked: () => boolean) {
  policy = normalizePolicy(initial)
  blocked = isBlocked
  if (started) return
  started = true
  set({ running })
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return
  try {
    await navigator.serviceWorker.register('/movil/sw.js', { scope: '/movil' })
  } catch {
    return
  }
  set({ supported: true, lastCheck: await db.getMeta<number>('updateLastCheck', 0) })
  try {
    const st = await sw<{ current: string | null; next: string | null }>({ type: 'status' })
    if (st.next && st.next !== running) set({ next: st.next })
    // Lo que la página ya cargó antes de existir el service worker queda guardado con la versión.
    const urls = [...performance.getEntriesByType('resource').map((e) => e.name), ...Array.from(document.scripts, (s) => s.src)]
    void sw({ type: 'cache', urls: urls.filter(Boolean) }).catch(() => null)
  } catch { /* se reintenta en el próximo ciclo */ }
  document.addEventListener('visibilitychange', () => { void tick() })
  window.setInterval(() => { void tick() }, 60_000)
  void tick()
}
