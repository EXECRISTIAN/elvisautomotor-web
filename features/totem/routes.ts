// Recorridos aprendidos: por qué lugares pasa cada cliente según su motivo de visita, para sugerir
// el siguiente paso. Se calcula con lo que ya pasó (pasos registrados al llamar); no hay tareas
// programadas: cada vez que se abre el panel se recalcula.

export type RouteTransition = { reason: string; from: string; to: string; count: number }
export type RoutePath = { reason: string; path: string[]; count: number }
export type RouteInsights = { transitions: RouteTransition[]; paths: RoutePath[]; visits: number }

/** 'start' = antes del primer llamado; 'done' = terminó la visita. */
export const ROUTE_START = 'start'
export const ROUTE_DONE = 'done'
export const MIN_SAMPLES = 3

export type RouteSuggestion = { to: string; count: number; total: number }

/** Lo más común después de `from` para ese motivo (o, si hay pocos datos, para cualquier motivo). */
export function suggestNext(insights: RouteInsights | null | undefined, reason: string, from: string | null): RouteSuggestion | null {
  if (!insights) return null
  const origin = from || ROUTE_START
  const pick = (rows: RouteTransition[]) => {
    const byTo = new Map<string, number>()
    for (const r of rows) byTo.set(r.to, (byTo.get(r.to) ?? 0) + r.count)
    const total = [...byTo.values()].reduce((a, b) => a + b, 0)
    if (total < MIN_SAMPLES) return null
    const [to, count] = [...byTo.entries()].sort((a, b) => b[1] - a[1])[0]
    return { to, count, total }
  }
  return pick(insights.transitions.filter((t) => t.reason === reason && t.from === origin)) ??
    pick(insights.transitions.filter((t) => t.from === origin))
}

/** Agrupa los pasos de cada visita en transiciones y recorridos completos. */
export function buildRouteInsights(visits: Array<{ reason: string; steps: string[]; finished: boolean }>): RouteInsights {
  const transitions = new Map<string, RouteTransition>()
  const paths = new Map<string, RoutePath>()
  const add = (reason: string, from: string, to: string) => {
    const key = `${reason}|${from}|${to}`
    const row = transitions.get(key) ?? { reason, from, to, count: 0 }
    row.count += 1
    transitions.set(key, row)
  }
  for (const visit of visits) {
    if (!visit.steps.length) continue
    // Pasos repetidos seguidos (volver a llamar al mismo lugar) cuentan una sola vez.
    const steps = visit.steps.filter((s, i) => s !== visit.steps[i - 1])
    add(visit.reason, ROUTE_START, steps[0])
    steps.slice(1).forEach((to, i) => add(visit.reason, steps[i], to))
    if (visit.finished) {
      add(visit.reason, steps[steps.length - 1], ROUTE_DONE)
      const key = `${visit.reason}|${steps.join('>')}`
      const row = paths.get(key) ?? { reason: visit.reason, path: steps, count: 0 }
      row.count += 1
      paths.set(key, row)
    }
  }
  return {
    transitions: [...transitions.values()],
    paths: [...paths.values()].sort((a, b) => b.count - a.count),
    visits: visits.length,
  }
}
