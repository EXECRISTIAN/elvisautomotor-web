'use client'

import { useMemo, useState } from 'react'
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DeskSection, Notice, Pill, Status } from '@/features/platform/components/desk'
import { TOTEM_REASON_LABELS } from '@/features/totem/options'
import { CALL_SOUNDS } from '@/features/totem/sounds'
import { ROUTE_DONE, type RouteInsights } from '@/features/totem/routes'
import { deleteTotemLocation, saveTotemLocation, type TotemLocationInput, type TotemLocationRow } from '../actions'
import { NativeSelect, ToggleRow } from './deskFields'

type User = { id: string; name: string }

const EMPTY: TotemLocationInput = { name: '', directions: '', showDirections: false, callSound: 'default', active: true, sortOrder: 0, staffIds: [] }

/** Selector "Mi lugar": dónde atiende quien tiene la sesión abierta. */
export function MyPlaceSelect({ locations, value, onChange, disabled }: {
  locations: TotemLocationRow[]
  value: string | null
  onChange: (id: string | null) => void
  disabled?: boolean
}) {
  const active = locations.filter((l) => l.active)
  if (!active.length) return null
  return (
    <label className="flex items-center gap-2 text-[13px]">
      <MapPin className="size-4 text-muted-foreground" aria-hidden />
      <span className="text-muted-foreground">Mi lugar</span>
      <NativeSelect label="Mi lugar" value={value ?? ''} onChange={(v) => onChange(v || null)} disabled={disabled}>
        <option value="">Sin lugar fijo</option>
        {active.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </NativeSelect>
    </label>
  )
}

export function TotemPlaces({
  locations, setLocations, users, insights, canEdit, enabled, learn, showDirections, myLocationId, onMyLocation,
}: {
  locations: TotemLocationRow[]
  setLocations: (fn: (list: TotemLocationRow[]) => TotemLocationRow[]) => void
  users: User[]
  insights: RouteInsights | null
  canEdit: boolean
  enabled: boolean
  learn: boolean
  showDirections: boolean
  myLocationId: string | null
  onMyLocation: (id: string | null) => void
}) {
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [form, setForm] = useState<TotemLocationInput>(EMPTY)
  const [busy, setBusy] = useState(false)
  const names = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l.name])), [locations])

  function startEdit(location?: TotemLocationRow) {
    setEditing(location?.id ?? 'new')
    setForm(location
      ? { id: location.id, name: location.name, directions: location.directions, showDirections: location.showDirections, callSound: location.callSound || 'default', active: location.active, sortOrder: location.sortOrder ?? 0, staffIds: location.staff.map((u) => u.id) }
      : { ...EMPTY, sortOrder: (locations.at(-1)?.sortOrder ?? 0) + 1 })
  }

  async function save() {
    setBusy(true)
    const previous = locations.find((l) => l.id === form.id)?.staff.map((u) => u.id) ?? []
    const response = await saveTotemLocation(form, previous)
    setBusy(false)
    if (!response.success) { toast.error(response.error); return }
    const row = response.data
    // Cada usuario tiene un solo lugar: si se lo asignó acá, sale de los otros.
    setLocations((list) => {
      const others = list.filter((l) => l.id !== row.id).map((l) => ({ ...l, staff: l.staff.filter((u) => !row.staff.some((s) => s.id === u.id)) }))
      return [...others, row].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name))
    })
    setEditing(null)
    toast.success('Lugar guardado.')
  }

  async function remove(location: TotemLocationRow) {
    if (!window.confirm(`¿Borrar "${location.name}"? Las visitas ya registradas conservan el nombre en su recorrido.`)) return
    const response = await deleteTotemLocation(location.id)
    if (!response.success) { toast.error(response.error); return }
    setLocations((list) => list.filter((l) => l.id !== location.id))
  }

  const toggleStaff = (id: string) => setForm((f) => ({ ...f, staffIds: f.staffIds.includes(id) ? f.staffIds.filter((x) => x !== id) : [...f.staffIds, id] }))
  const pathLabel = (path: string[]) => path.map((id) => names[id] ?? 'Lugar borrado').join(' → ')

  const byReason = useMemo(() => {
    const map = new Map<string, NonNullable<RouteInsights>['paths']>()
    for (const p of insights?.paths ?? []) map.set(p.reason, [...(map.get(p.reason) ?? []), p])
    return [...map.entries()]
  }, [insights])

  const form_ = (
    <div className="space-y-4 rounded-md border bg-card p-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
        <div className="grid gap-1.5">
          <Label htmlFor="place-name">Nombre o número</Label>
          <Input id="place-name" value={form.name} maxLength={60} placeholder="Box 3, Escritorio de Financiación, Caja…" onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="place-order">Orden</Label>
          <Input id="place-order" type="number" value={String(form.sortOrder)} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })} />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="place-directions">Cómo llegar (opcional)</Label>
        <textarea id="place-directions" className="min-h-16 rounded-md border bg-background px-3 py-2 text-[14px]" maxLength={240} placeholder="Al fondo de la agencia, a la derecha del 0 km en exhibición." value={form.directions} onChange={(e) => setForm({ ...form, directions: e.target.value })} />
      </div>
      <NativeSelect label="Sonido al llamar a este lugar" value={form.callSound} onChange={(v) => setForm({ ...form, callSound: v })}>
        <option value="default">El general (Opciones → Llamados)</option>
        {CALL_SOUNDS.filter((s) => s.value !== 'custom').map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
      </NativeSelect>
      <div className="divide-y rounded-md border">
        <ToggleRow label="Mostrar y decir cómo llegar" hint={showDirections ? 'Aparece en la TV y se dice en el llamado.' : 'Está apagado en Opciones → Lugares: no se va a mostrar hasta que lo actives ahí.'} checked={form.showDirections} onChange={(v) => setForm({ ...form, showDirections: v })} />
        <ToggleRow label="Lugar activo" hint="Inactivo, no aparece para llamar." checked={form.active} onChange={(v) => setForm({ ...form, active: v })} />
      </div>
      {users.length > 0 && (
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium">Quién atiende acá <span className="font-normal text-muted-foreground">(cada usuario tiene un solo lugar)</span></legend>
          <div className="flex flex-wrap gap-2">
            {users.map((u) => (
              <Pill key={u.id} size="sm" variant={form.staffIds.includes(u.id) ? 'primary' : 'raised'} onClick={() => toggleStaff(u.id)}>{u.name}</Pill>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex justify-end gap-2">
        <Pill variant="plain" onClick={() => setEditing(null)} disabled={busy}>Cancelar</Pill>
        <Pill variant="primary" onClick={save} disabled={busy || !form.name.trim()}>{busy ? 'Guardando…' : 'Guardar lugar'}</Pill>
      </div>
    </div>
  )

  return (
    <div className="max-w-3xl space-y-8">
      {!enabled && <Notice tone="warn">Llamar a un lugar está apagado (Opciones del tótem → Lugares y recorridos). Podés cargar los lugares igual; se usan cuando lo actives.</Notice>}

      <DeskSection title="Mi lugar">
        <div className="flex flex-wrap items-center gap-3 rounded-md border bg-card px-4 py-3">
          <MyPlaceSelect locations={locations} value={myLocationId} onChange={onMyLocation} />
          <span className="text-[12px] text-muted-foreground">Cuando tocás <b>Llamar</b> sin elegir otro lugar, el cliente va a tu lugar.</span>
        </div>
      </DeskSection>

      <DeskSection
        title="Lugares de atención"
        count={locations.length}
        actions={canEdit && editing !== 'new' ? <Pill size="sm" onClick={() => startEdit()}><Plus /> Agregar lugar</Pill> : undefined}
      >
        {editing === 'new' && <div className="mb-3">{form_}</div>}
        {locations.length === 0 && editing !== 'new' ? (
          <Notice>Todavía no hay lugares. Agregá los boxes, escritorios u oficinas a los que se llama a los clientes (por ejemplo: Recepción, Box 1, Financiación, Caja).</Notice>
        ) : (
          <div className="divide-y rounded-md border bg-card">
            {locations.map((l) => editing === l.id ? (
              <div key={l.id} className="p-2">{form_}</div>
            ) : (
              <div key={l.id} className={`flex flex-wrap items-start justify-between gap-3 px-4 py-3 ${l.active ? '' : 'opacity-60'}`}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[14px] font-medium">
                    {l.name}
                    {!l.active && <Status tone="idle">Inactivo</Status>}
                    {l.id === myLocationId && <Status tone="info">Mi lugar</Status>}
                  </div>
                  {l.directions && <div className="text-[12px] text-muted-foreground">{l.showDirections ? 'Indica cómo llegar: ' : 'Cómo llegar (no se muestra): '}{l.directions}</div>}
                  <div className="text-[12px] text-muted-foreground">{l.staff.length ? `Atienden: ${l.staff.map((u) => u.name).join(', ')}` : 'Sin usuarios asignados'}</div>
                </div>
                {canEdit && (
                  <div className="flex gap-2">
                    <Pill size="sm" variant="plain" onClick={() => startEdit(l)}><Pencil /> Editar</Pill>
                    <Pill size="sm" variant="plain" onClick={() => remove(l)} aria-label={`Borrar ${l.name}`}><Trash2 /></Pill>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </DeskSection>

      <DeskSection title="Recorridos aprendidos" count={insights?.visits ?? 0}>
        {!learn ? (
          <Notice>El aprendizaje de recorridos está apagado (Opciones del tótem → Lugares y recorridos).</Notice>
        ) : !byReason.length ? (
          <Notice>Todavía no hay suficientes visitas. Cada vez que llamás a un cliente a un lugar y lo pasás al siguiente, el sistema aprende el recorrido habitual de cada motivo y te sugiere a dónde mandarlo.</Notice>
        ) : (
          <div className="space-y-3">
            <p className="text-[13px] text-muted-foreground">Recorridos más comunes de los últimos 120 días, según el motivo de la visita. Con 3 o más casos iguales, al llamar o pasar a un cliente se sugiere el siguiente lugar.</p>
            <div className="divide-y rounded-md border bg-card">
              {byReason.map(([reason, paths]) => {
                const total = paths.reduce((a, p) => a + p.count, 0)
                return (
                  <div key={reason} className="px-4 py-3">
                    <div className="text-[14px] font-medium">{(TOTEM_REASON_LABELS[reason] ?? reason).replace(/ /g, ' ')}</div>
                    <ul className="mt-1 space-y-0.5 text-[13px]">
                      {paths.slice(0, 3).map((p) => (
                        <li key={p.path.join('>')} className="flex justify-between gap-3">
                          <span>{pathLabel(p.path)} → <span className="text-muted-foreground">terminó</span></span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">{p.count} de {total}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </DeskSection>
    </div>
  )
}

/** Texto de la sugerencia: "Sugerido: Financiación (7 de 10)". */
export function suggestionLabel(to: string, count: number, total: number, names: Record<string, string>) {
  return `${to === ROUTE_DONE ? 'Lo habitual: terminar acá' : `Sugerido: ${names[to] ?? '—'}`} (${count} de ${total})`
}
