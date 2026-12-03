/**
 * Política de actualización común a las apps (celular, tablet, TV): si se actualiza sola, cada cuánto
 * busca versiones nuevas y en qué momento del día las instala. Todo corre en el propio equipo mientras
 * la app está abierta; no hay servicios en segundo plano.
 */

export type UpdatePolicy = {
  /** Buscar, descargar e instalar solas. Si está apagado, solo con los botones. */
  auto: boolean
  /** Cada cuántas horas buscar una versión nueva. */
  everyHours: number
  /** 'ready': instalar apenas se descarga. 'window': esperar a la franja horaria. */
  when: 'ready' | 'window'
  /** Franja horaria (hora local del equipo), "HH:MM". Puede cruzar la medianoche (22:00 → 06:00). */
  from: string
  to: string
}

export const DEFAULT_UPDATE_POLICY: UpdatePolicy = { auto: true, everyHours: 6, when: 'ready', from: '03:00', to: '06:00' }

export const CHECK_EVERY_OPTIONS = [1, 3, 6, 12, 24] as const

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/

export const minutesOf = (value: string) => {
  const m = HHMM.exec(value)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

/** Normaliza lo guardado (o lo que manda el panel) a una política válida. */
export function normalizePolicy(input: Partial<UpdatePolicy> | null | undefined): UpdatePolicy {
  const p = { ...DEFAULT_UPDATE_POLICY, ...(input || {}) }
  const every = Number(p.everyHours)
  return {
    auto: Boolean(p.auto),
    everyHours: Number.isFinite(every) ? Math.min(168, Math.max(1, Math.round(every))) : DEFAULT_UPDATE_POLICY.everyHours,
    when: p.when === 'window' ? 'window' : 'ready',
    from: minutesOf(String(p.from)) == null ? DEFAULT_UPDATE_POLICY.from : String(p.from),
    to: minutesOf(String(p.to)) == null ? DEFAULT_UPDATE_POLICY.to : String(p.to),
  }
}

/** ¿La hora actual está dentro de la franja? Con desde = hasta se toma el día entero. */
export function inWindow(from: string, to: string, now = new Date()) {
  const a = minutesOf(from)
  const b = minutesOf(to)
  if (a == null || b == null || a === b) return true
  const t = now.getHours() * 60 + now.getMinutes()
  return a < b ? t >= a && t < b : t >= a || t < b
}

/** ¿Toca buscar una versión nueva? */
export function checkDue(policy: UpdatePolicy, lastCheck: number, now = Date.now()) {
  return policy.auto && now - lastCheck >= policy.everyHours * 3600_000
}

/** ¿Se puede instalar ahora una versión ya descargada? */
export function installAllowed(policy: UpdatePolicy, now = new Date()) {
  return policy.when === 'ready' || inWindow(policy.from, policy.to, now)
}

export function describePolicy(p: UpdatePolicy) {
  if (!p.auto) return 'Actualización manual'
  const every = p.everyHours === 1 ? 'cada hora' : p.everyHours === 24 ? 'una vez por día' : `cada ${p.everyHours} horas`
  return `Busca ${every} · instala ${p.when === 'ready' ? 'apenas está lista' : `entre las ${p.from} y las ${p.to}`}`
}
