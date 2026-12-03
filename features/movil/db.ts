/**
 * Datos guardados en el teléfono (IndexedDB). Sobreviven a cerrar la app, apagar el teléfono y a las
 * actualizaciones de la app: cada versión nueva de la base solo agrega lo que le falta (migraciones),
 * nunca borra lo que había.
 */
import type { MChange, MCustomer, MLead } from './types'

const NAME = 'elvis-movil'
const VERSION = 1

/** Cambio pendiente, con su número de orden y estado de envío. */
export type StoredChange = MChange & { seq?: number; attempts: number; state: 'pending' | 'rejected'; message?: string }

let opening: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  if (opening) return opening
  opening = new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, VERSION)
    req.onupgradeneeded = (event) => {
      const db = req.result
      const from = event.oldVersion
      // v1: estructura inicial. Las próximas versiones agregan acá su paso ("if (from < 2) …").
      if (from < 1) {
        db.createObjectStore('customers', { keyPath: 'id' })
        const leads = db.createObjectStore('leads', { keyPath: 'id' })
        leads.createIndex('customerId', 'customerId')
        db.createObjectStore('changes', { keyPath: 'seq', autoIncrement: true })
        db.createObjectStore('meta')
      }
    }
    req.onsuccess = () => {
      const db = req.result
      // Otra pestaña abrió una versión más nueva: cerrar para no trabarla.
      db.onversionchange = () => { db.close(); opening = null }
      resolve(db)
    }
    req.onerror = () => { opening = null; reject(req.error) }
    req.onblocked = () => { /* espera a que se cierre la otra pestaña */ }
  })
  return opening
}

type StoreName = 'customers' | 'leads' | 'changes' | 'meta'

function done(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

function request<T>(req: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await open()
  return request(db.transaction(store).objectStore(store).getAll()) as Promise<T[]>
}

export async function getOne<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  const db = await open()
  return request(db.transaction(store).objectStore(store).get(key)) as Promise<T | undefined>
}

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const value = await getOne<T>('meta', key)
  return value === undefined ? fallback : value
}

export async function setMeta(key: string, value: unknown) {
  const db = await open()
  const tx = db.transaction('meta', 'readwrite')
  tx.objectStore('meta').put(value, key)
  await done(tx)
}

/** Guarda lo que llegó del sistema y borra lo que ya no existe allá. */
export async function applySync(customers: MCustomer[], leads: MLead[], keepCustomerIds: Set<string> | null, keepLeadIds: Set<string> | null) {
  const db = await open()
  const tx = db.transaction(['customers', 'leads'], 'readwrite')
  const cs = tx.objectStore('customers')
  const ls = tx.objectStore('leads')
  for (const c of customers) cs.put(c)
  for (const l of leads) ls.put(l)
  if (keepCustomerIds) {
    const keys = (await request(cs.getAllKeys())) as string[]
    for (const k of keys) if (!keepCustomerIds.has(k) && !k.startsWith('tmp_')) cs.delete(k)
  }
  if (keepLeadIds) {
    const keys = (await request(ls.getAllKeys())) as string[]
    for (const k of keys) if (!keepLeadIds.has(k) && !k.startsWith('tmp_')) ls.delete(k)
  }
  await done(tx)
}

export async function putRecord(store: 'customers' | 'leads', value: MCustomer | MLead) {
  const db = await open()
  const tx = db.transaction(store, 'readwrite')
  tx.objectStore(store).put(value)
  await done(tx)
}

export async function deleteRecord(store: 'customers' | 'leads', key: string) {
  const db = await open()
  const tx = db.transaction(store, 'readwrite')
  tx.objectStore(store).delete(key)
  await done(tx)
}

export async function addChange(change: MChange) {
  const db = await open()
  const tx = db.transaction('changes', 'readwrite')
  tx.objectStore('changes').add({ ...change, attempts: 0, state: 'pending' } satisfies StoredChange)
  await done(tx)
}

export async function getChanges(): Promise<StoredChange[]> {
  const all = await getAll<StoredChange>('changes')
  return all.sort((a, b) => (a.seq || 0) - (b.seq || 0))
}

export async function putChange(change: StoredChange) {
  const db = await open()
  const tx = db.transaction('changes', 'readwrite')
  tx.objectStore('changes').put(change)
  await done(tx)
}

export async function removeChange(seq: number) {
  const db = await open()
  const tx = db.transaction('changes', 'readwrite')
  tx.objectStore('changes').delete(seq)
  await done(tx)
}

/** Borra todos los datos del teléfono (al cerrar sesión o a pedido). La configuración se conserva si se pide. */
export async function wipe(keepSettings: boolean) {
  const db = await open()
  const settings = keepSettings ? await getOne('meta', 'settings') : undefined
  const tx = db.transaction(['customers', 'leads', 'changes', 'meta'], 'readwrite')
  for (const s of ['customers', 'leads', 'changes', 'meta'] as const) tx.objectStore(s).clear()
  if (settings !== undefined) tx.objectStore('meta').put(settings, 'settings')
  await done(tx)
}
