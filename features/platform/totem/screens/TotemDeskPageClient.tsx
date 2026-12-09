'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ExternalLink, RefreshCw, Save, Tv } from 'lucide-react'
import { toast } from 'sonner'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageContainer } from '@/features/dashboard/components/PageContainer'
import { basePath } from '@/features/dashboard/lib/config'
import { DeskHeader, DeskSection, DeskTable, Notice, Pill, Segmented, Status, Td, Th, Tr, type DeskTone } from '@/features/platform/components/desk'
import {
  TOTEM_ID_LABELS, TOTEM_ID_OPTIONS, TOTEM_REASON_LABELS, TOTEM_REASONS, TOTEM_STATUS_LABELS,
  TOTEM_TICKET_FORMATS, TOTEM_TICKET_SEPARATORS, TOTEM_TICKET_TYPES, ticketExample, ticketSettingsFrom, type TotemTicketFormat, type TotemTicketType,
} from '@/features/totem/options'
import { suggestNext, type RouteInsights } from '@/features/totem/routes'
import { getTotemDesk, saveTotemSettings, setMyTotemLocation, totemAction, type TotemAction, type TotemLocationRow, type TotemSettings, type TotemVisitRow } from '../actions'
import { ChoiceGroup, NativeSelect, TextRow, ToggleRow } from './deskFields'
import { TotemCallSettings } from './TotemCallSettings'
import { MyPlaceSelect, suggestionLabel, TotemPlaces } from './TotemPlaces'
import { TotemScreens } from './TotemScreens'

const STATUS_TONE: Record<string, DeskTone> = { waiting: 'warn', attending: 'info', done: 'ok', left: 'idle' }
const REFRESH_MS = 20_000

function hour(value: string) {
  return new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date(value))
}
function day(value: string) {
  return new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date(value))
}
function minutesSince(value: string) {
  return Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 60000))
}
function waitLabel(minutes: number) {
  if (minutes < 1) return 'recién'
  if (minutes < 60) return `hace ${minutes} min`
  return `hace ${Math.floor(minutes / 60)} h ${minutes % 60} min`
}
function phoneLabel(digits: string) {
  return digits.length === 10 ? `${digits.slice(0, 2)} ${digits.slice(2, 6)}-${digits.slice(6)}` : digits
}
function dniLabel(digits: string) {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

type Tab = 'queue' | 'places' | 'screens' | 'settings'
type Range = '1' | '7' | '30'

export function TotemDeskPageClient({
  initialSettings,
  initialVisits,
  initialLocations,
  initialInsights,
  users,
  me,
  canEdit,
  initialError,
}: {
  initialSettings: TotemSettings
  initialVisits: TotemVisitRow[]
  initialLocations: TotemLocationRow[]
  initialInsights: RouteInsights | null
  users: { id: string; name: string }[]
  me: { id: string; name: string; locationId: string | null } | null
  canEdit: boolean
  initialError: string | null
}) {
  const [tab, setTab] = useState<Tab>('queue')
  const [range, setRange] = useState<Range>('1')
  const [visits, setVisits] = useState(initialVisits)
  const [settings, setSettings] = useState(initialSettings)
  const [saved, setSaved] = useState(initialSettings)
  const [error, setError] = useState(initialError)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [locations, setLocations] = useState(initialLocations)
  const [insights, setInsights] = useState(initialInsights)
  const [myLocationId, setMyLocationId] = useState(me?.locationId ?? null)
  // Lugar elegido en cada fila (si no se elige, se usa el sugerido).
  const [targets, setTargets] = useState<Record<string, string>>({})
  const [mounted, setMounted] = useState(false)
  const [, setTick] = useState(0)

  useEffect(() => { const id = requestAnimationFrame(() => setMounted(true)); return () => cancelAnimationFrame(id) }, [])

  const load = useCallback(async (nextRange: Range = range) => {
    setLoading(true)
    const response = await getTotemDesk(Number(nextRange))
    setLoading(false)
    if (!response.success) { setError(response.error); return }
    setError(null)
    setVisits(response.data.visits)
    setLocations(response.data.locations)
    setInsights(response.data.insights)
  }, [range])

  // La fila de espera se actualiza sola mientras el panel está abierto.
  useEffect(() => {
    if (tab !== 'queue') return
    const timer = setInterval(() => { void load(); setTick((t) => t + 1) }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [tab, load])

  const counts = useMemo(() => ({
    waiting: visits.filter((v) => v.status === 'waiting').length,
    attending: visits.filter((v) => v.status === 'attending').length,
    done: visits.filter((v) => v.status === 'done').length,
  }), [visits])

  const byReason = useMemo(() => {
    const map = new Map<string, number>()
    for (const v of visits) map.set(v.reason, (map.get(v.reason) ?? 0) + 1)
    return [...map.entries()].sort((a, b) => b[1] - a[1])
  }, [visits])

  const ordered = useMemo(() => {
    const rank: Record<string, number> = { waiting: 0, attending: 1, done: 2, left: 3 }
    return [...visits].sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9) ||
      (a.status === 'waiting' ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt)))
  }, [visits])

  const placesOn = Boolean(saved.locationsEnabled) && locations.some((l) => l.active)
  const activePlaces = locations.filter((l) => l.active)
  const placeNames = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l.name])), [locations])

  /** A dónde se sugiere llamar (en espera) o mandar (en atención) a cada visita. */
  function suggestionFor(v: TotemVisitRow) {
    if (!saved.learnRoutes) return null
    const from = v.status === 'attending' ? v.location?.id ?? null : null
    if (v.status === 'waiting' && v.location) return null
    const hint = suggestNext(insights, v.reason, from)
    if (!hint) return null
    if (hint.to !== 'done' && !activePlaces.some((l) => l.id === hint.to)) return null
    return hint
  }
  function defaultTarget(v: TotemVisitRow) {
    if (targets[v.id] !== undefined) return targets[v.id]
    const hint = suggestionFor(v)
    if (v.status === 'waiting') return v.location?.id || (hint && hint.to !== 'done' ? hint.to : '') || myLocationId || ''
    return hint && hint.to !== 'done' ? hint.to : ''
  }

  async function act(visit: TotemVisitRow, action: TotemAction, locationId?: string | null) {
    setBusyId(visit.id)
    const response = await totemAction(visit.id, action, locationId)
    setBusyId(null)
    if (!response.success) { toast.error(response.error); return }
    setVisits((list) => list.map((v) => (v.id === visit.id ? response.data : v)))
    setTargets(({ [visit.id]: _drop, ...rest }) => rest)
    if (action === 'transfer') toast.success(locationId ? `Queda esperando para ${placeNames[locationId] ?? 'el siguiente lugar'}. Lo llaman desde ahí.` : 'Volvió a la fila general.')
  }

  async function changeMyLocation(id: string | null) {
    const previous = myLocationId
    setMyLocationId(id)
    const response = await setMyTotemLocation(id)
    if (!response.success) { setMyLocationId(previous); toast.error(response.error); return }
    setLocations((list) => list.map((l) => ({
      ...l,
      staff: l.id === id
        ? (l.staff.some((u) => u.id === me?.id) ? l.staff : [...l.staff, { id: me!.id, name: me!.name }])
        : l.staff.filter((u) => u.id !== me?.id),
    })))
    toast.success(id ? `Tu lugar: ${placeNames[id]}.` : 'Sin lugar fijo.')
  }

  const dirty = JSON.stringify(settings) !== JSON.stringify(saved)

  async function save() {
    setSaving(true)
    const response = await saveTotemSettings(settings)
    setSaving(false)
    if (!response.success) { toast.error(response.error || 'No se pudo guardar.'); return }
    setSettings({ ...response.data, ttsKey: '' })
    setSaved({ ...response.data, ttsKey: '' })
    toast.success('Configuración del tótem guardada. La pantalla la toma en menos de un minuto.')
  }

  const set = (field: string, value: boolean | string | number) => setSettings((s) => ({ ...s, [field]: value }))
  // Vista previa: misma lógica que usa el tótem para armar el código.
  const ticket = ticketSettingsFrom(settings as Record<string, any>)
  const ticketType = ticket.type
  const formatInfo = TOTEM_TICKET_FORMATS.find((f) => f.value === ticket.format)!
  const letterMode = formatInfo.usesLetters
  const letterField = letterMode === 'two' ? 'ticketPrefixes' : 'ticketLetters'
  const letterValues = ((settings[letterField] ?? {}) as Record<string, string>)
  const setLetter = (key: string, value: string) => {
    const size = letterMode === 'two' ? 2 : 1
    const clean = value.toUpperCase().replace(/[^A-Z]/g, '').slice(-size)
    setSettings((s) => ({ ...s, [letterField]: { ...((s[letterField] ?? {}) as Record<string, string>), [key]: clean } }))
  }
  const setType = (type: TotemTicketType) => setSettings((s) => ({
    ...s,
    ticketType: type,
    ticketFormat: TOTEM_TICKET_FORMATS.find((f) => f.type === type)!.value,
  }))
  const usedLetters = TOTEM_REASONS.filter((r) => settings[r.field]).map((r) => ticket[letterMode === 'two' ? 'prefixes' : 'letters'][r.key])
  const repeatedLetters = [...new Set(usedLetters.filter((l, i) => usedLetters.indexOf(l) !== i))]
  const incompleteLetter = TOTEM_REASONS.some((r) => settings[r.field] && (letterValues[r.key] ?? '').length !== (letterMode === 'two' ? 2 : 1))
  const usesSeparator = ticket.type === 'alphanumeric'

  const activeIds = TOTEM_ID_OPTIONS.filter((o) => settings[o.field]).length
  const activeReasons = TOTEM_REASONS.filter((r) => settings[r.field]).length

  const breadcrumbs = [
    { type: 'link' as const, label: 'Inicio', href: basePath },
    { type: 'page' as const, label: 'Ventas' },
    { type: 'page' as const, label: 'Tótem' },
  ]

  const header = (
    <DeskHeader
      title="Tótem de bienvenida"
      meta={
        saved.active
          ? `${counts.waiting} esperando · ${counts.attending} en atención · ${counts.done} atendidos${range === '1' ? ' hoy' : ''}`
          : 'Tótem apagado: la pantalla solo muestra el saludo'
      }
      actions={
        <>
          <Pill variant="plain" onClick={() => void load()} disabled={loading}><RefreshCw className={loading ? 'animate-spin' : ''} /> Actualizar</Pill>
          <Pill asChild><Link href="/totem" target="_blank"><ExternalLink /> Abrir pantalla del tótem</Link></Pill>
          <Pill asChild><Link href="/totem/pantalla" target="_blank"><Tv /> Abrir pantalla de turnos (TV)</Link></Pill>
        </>
      }
    />
  )

  return (
    <PageContainer title="Tótem" header={header} breadcrumbs={breadcrumbs}>
      <div className="min-w-0 max-w-full space-y-6 px-4 pb-24 md:px-6">
        <Segmented
          label="Sección"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'queue', label: 'Fila de espera', count: counts.waiting, tone: counts.waiting ? 'warn' : undefined },
            { value: 'places', label: 'Lugares', count: activePlaces.length },
            { value: 'screens', label: 'Pantallas (TV)' },
            { value: 'settings', label: 'Opciones del tótem' },
          ]}
        />

        {error && <Notice tone="bad">{error}</Notice>}

        {tab === 'queue' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Segmented
                label="Período"
                size="sm"
                value={range}
                onChange={(value) => { setRange(value); void load(value) }}
                options={[{ value: '1', label: 'Hoy' }, { value: '7', label: '7 días' }, { value: '30', label: '30 días' }]}
              />
              {placesOn && me && <MyPlaceSelect locations={locations} value={myLocationId} onChange={(id) => void changeMyLocation(id)} />}
              {byReason.length > 0 && (
                <p className="text-[13px] text-muted-foreground">
                  {byReason.map(([key, n]) => `${TOTEM_REASON_LABELS[key] ?? key}: ${n}`).join(' · ')}
                </p>
              )}
            </div>

            <DeskSection title="Visitas registradas en el tótem" count={visits.length}>
              {ordered.length === 0 ? (
                <Notice>Todavía no hay visitas {range === '1' ? 'hoy' : 'en este período'}. Cuando alguien se registre en el tótem aparece acá.</Notice>
              ) : (
                <DeskTable>
                  <thead>
                    <tr>
                      <Th>Turno</Th>
                      <Th>Llegó</Th>
                      <Th>Cliente</Th>
                      <Th>Motivo</Th>
                      <Th priority={2}>{placesOn ? 'Lugar · atendió' : 'Atendió'}</Th>
                      <Th>Estado</Th>
                      <Th align="right">Acciones</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordered.map((v) => {
                      const contact = v.identification === 'dni' ? `DNI ${dniLabel(v.dni)}` : v.identification === 'phone' ? `Cel. ${phoneLabel(v.phone)}` : 'Sin datos'
                      const waited = minutesSince(v.createdAt)
                      return (
                        <Tr key={v.id}>
                          <Td className="whitespace-nowrap font-mono text-[14px] font-semibold tabular-nums">{v.ticketCode || v.turnNumber || '—'}</Td>
                          <Td className="whitespace-nowrap">
                            <div>{range === '1' ? hour(v.createdAt) : `${day(v.createdAt)} ${hour(v.createdAt)}`}</div>
                            {mounted && v.status === 'waiting' && <div className={waited >= 10 ? 'text-[12px] font-medium text-amber-700 dark:text-amber-300' : 'text-[12px] text-muted-foreground'}>{waitLabel(waited)}</div>}
                          </Td>
                          <Td>
                            <div className="font-medium">{v.name || (v.customer ? `${v.customer.firstName} ${v.customer.lastName}`.trim() : 'Sin nombre')}</div>
                            <div className="text-[12px] text-muted-foreground">
                              {contact}
                              {(v.previousVisits ?? 0) > 0 && ` · vino ${v.previousVisits} ${v.previousVisits === 1 ? 'vez' : 'veces'} antes`}
                              {v.customer && <> · <Link className="underline underline-offset-2" href={`${basePath}/platform/customers/${v.customer.id}`}>ficha de cliente</Link></>}
                              {v.lead && <> · <Link className="underline underline-offset-2" href={`${basePath}/platform/crm/${v.lead.id}`}>consulta en el CRM</Link></>}
                            </div>
                            {v.identification === 'phone' && (
                              <a className="text-[12px] text-emerald-700 underline underline-offset-2 dark:text-emerald-300" href={`https://wa.me/549${v.phone}`} target="_blank" rel="noreferrer">WhatsApp</a>
                            )}
                          </Td>
                          <Td>
                            <div>{TOTEM_REASON_LABELS[v.reason] ?? v.reason}</div>
                            {v.vehicleDetail && <div className="text-[12px] text-muted-foreground">Trae: {v.vehicleDetail}</div>}
                          </Td>
                          <Td priority={2} className="text-muted-foreground">
                            {placesOn && v.location && <div className="font-medium text-foreground">{v.status === 'waiting' ? `Espera para ${v.location.name}` : v.location.name}</div>}
                            {v.attendedBy?.name ?? (v.location ? '' : '—')}{v.attendedAt && v.attendedBy ? ` · ${hour(v.attendedAt)}` : ''}
                          </Td>
                          <Td><Status tone={STATUS_TONE[v.status] ?? 'idle'}>{TOTEM_STATUS_LABELS[v.status] ?? v.status}</Status></Td>
                          <Td align="right">
                            <RowActions
                              visit={v}
                              busy={busyId === v.id}
                              places={placesOn ? activePlaces : []}
                              target={defaultTarget(v)}
                              setTarget={(id) => setTargets((t) => ({ ...t, [v.id]: id }))}
                              hint={(() => { const h = suggestionFor(v); return h ? suggestionLabel(h.to, h.count, h.total, placeNames) : '' })()}
                              onAction={(action, locationId) => void act(v, action, locationId)}
                            />
                          </Td>
                        </Tr>
                      )
                    })}
                  </tbody>
                </DeskTable>
              )}
            </DeskSection>
          </>
        )}

        {tab === 'places' && (
          <TotemPlaces
            locations={locations}
            setLocations={setLocations}
            users={users}
            insights={insights}
            canEdit={canEdit}
            enabled={Boolean(saved.locationsEnabled)}
            learn={Boolean(saved.learnRoutes)}
            showDirections={Boolean(saved.showDirections)}
            myLocationId={myLocationId}
            onMyLocation={(id) => void changeMyLocation(id)}
          />
        )}

        {tab === 'screens' && <TotemScreens canEdit={canEdit} />}

        {tab === 'settings' && (
          <div className="max-w-3xl space-y-8">
            {!canEdit && <Notice tone="warn">Solo un administrador puede cambiar las opciones del tótem. Las ves en modo lectura.</Notice>}
            {canEdit && activeIds === 0 && <Notice tone="warn">No hay ninguna forma de registrarse activa: el tótem mostrará solo el saludo.</Notice>}
            {canEdit && activeReasons === 0 && <Notice tone="warn">No hay ningún motivo de visita activo: el tótem mostrará solo el saludo.</Notice>}

            <DeskSection title="General">
              <div className="divide-y rounded-md border bg-card">
                <ToggleRow label="Tótem encendido" hint="Apagado, la pantalla muestra el saludo y pide acercarse a recepción." checked={Boolean(settings.active)} onChange={(v) => set('active', v)} disabled={!canEdit} />
                <div className="px-4 py-3">
                  <ChoiceGroup label="Forma de registrarse" value={settings.registration === 'full' ? 'full' : 'quick'} onChange={(v) => set('registration', v)} disabled={!canEdit}
                    options={[{ value: 'quick', label: 'Rápida', hint: 'Como está: el cliente elige cómo identificarse y puede saltar el nombre.' }, { value: 'full', label: 'Completa', hint: 'Pide DNI, celular, nombre y apellido, motivo y auto, uno después del otro.' }]} />
                </div>
                {settings.registration !== 'full' && <ToggleRow label="Pedir el nombre" hint="El cliente puede saltarlo." checked={Boolean(settings.askName)} onChange={(v) => set('askName', v)} disabled={!canEdit} />}
                {settings.registration !== 'full' && settings.askName && <ToggleRow label="Pedir el apellido" hint="Un paso aparte, después del nombre." checked={Boolean(settings.askSurname)} onChange={(v) => set('askSurname', v)} disabled={!canEdit} />}
                <ToggleRow label="Preguntar qué auto trae" hint="Solo en Vender mi auto, Plan canje y Entregar mi 0 km. El cliente puede saltarlo." checked={Boolean(settings.askVehicle)} onChange={(v) => set('askVehicle', v)} disabled={!canEdit} />
                <ToggleRow label="Crear consulta en el CRM" hint="Si deja su celular, la visita queda como consulta (origen: agencia) en Consultas, vinculada a la ficha del cliente." checked={Boolean(settings.createLead)} onChange={(v) => set('createLead', v)} disabled={!canEdit} />
              </div>
            </DeskSection>

            <DeskSection title="Código de turno" actions={<span className="text-[13px] text-muted-foreground">Así se ve: <span className="font-mono text-[15px] font-semibold text-foreground">{settings.showTurnNumber ? ticketExample(ticket) : 'no se muestra'}</span></span>}>
              <div className="space-y-5">
                <div className="divide-y rounded-md border bg-card">
                  <ToggleRow label="Mostrar código de turno" hint="El cliente lo ve al terminar y el vendedor lo llama por ese código. La numeración empieza de cero cada día." checked={Boolean(settings.showTurnNumber)} onChange={(v) => set('showTurnNumber', v)} disabled={!canEdit} />
                </div>

                <ChoiceGroup label="Tipo de turno" value={ticketType} options={TOTEM_TICKET_TYPES} onChange={setType} disabled={!canEdit} />

                <fieldset className="grid gap-2" disabled={!canEdit}>
                  <legend className="mb-2 text-sm font-medium">Formato</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {TOTEM_TICKET_FORMATS.filter((f) => f.type === ticketType).map((f) => {
                      const selected = ticket.format === f.value
                      return (
                        <label key={f.value} className={`flex cursor-pointer items-start gap-3 rounded-md border bg-card px-4 py-3 ${selected ? 'border-foreground ring-1 ring-foreground' : ''}`}>
                          <input type="radio" className="mt-1.5 accent-current" checked={selected} onChange={() => set('ticketFormat', f.value)} />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                              <span className="text-[14px] font-medium">{f.label}</span>
                              <span className="font-mono text-[15px] font-semibold">{ticketExample({ ...ticket, format: f.value as TotemTicketFormat })}</span>
                            </span>
                            <span className="block text-[12px] text-muted-foreground">{f.hint}</span>
                            {f.secure && <span className="mt-1 inline-block rounded-[3px] bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">No se puede adivinar</span>}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </fieldset>

                {formatInfo.usesDigits && (
                  <div className="grid gap-1.5">
                    <Label>Cantidad de dígitos</Label>
                    <div className="flex flex-wrap gap-2">
                      {[2, 3, 4].map((d) => (
                        <Pill key={d} variant={ticket.digits === d ? 'primary' : 'raised'} disabled={!canEdit} onClick={() => set('ticketDigits', d)}>
                          {d} dígitos · <span className="font-mono">{ticketExample({ ...ticket, digits: d })}</span>
                        </Pill>
                      ))}
                    </div>
                  </div>
                )}

                {usesSeparator && (
                  <div className="grid gap-1.5">
                    <Label>Separador entre letras y números</Label>
                    <div className="flex flex-wrap gap-2">
                      {TOTEM_TICKET_SEPARATORS.map((sep) => (
                        <Pill key={sep.value} variant={ticket.separator === sep.value ? 'primary' : 'raised'} disabled={!canEdit} onClick={() => set('ticketSeparator', sep.value)}>
                          {sep.label} · <span className="font-mono">{ticketExample({ ...ticket, separator: sep.value })}</span>
                        </Pill>
                      ))}
                    </div>
                  </div>
                )}

                {letterMode && (
                  <div className="grid gap-2">
                    <Label>{letterMode === 'two' ? 'Dos letras de cada motivo' : 'Letra de cada motivo'}{formatInfo.secure ? '' : ' (cada una lleva su propio orden)'}</Label>
                    {repeatedLetters.length > 0 && <Notice tone="warn">{repeatedLetters.join(', ')} está en más de un motivo activo: esos motivos comparten la misma fila.</Notice>}
                    {incompleteLetter && <Notice tone="warn">Hay motivos con letras incompletas: se usarán las de fábrica.</Notice>}
                    <div className="divide-y rounded-md border bg-card">
                      {TOTEM_REASONS.map((r) => (
                        <div key={r.key} className={`flex items-center justify-between gap-4 px-4 py-2.5 ${settings[r.field] ? '' : 'opacity-50'}`}>
                          <span className="min-w-0 text-[14px]">
                            {r.label}
                            {!settings[r.field] && <span className="ml-2 text-[12px] text-muted-foreground">(motivo inactivo)</span>}
                          </span>
                          <span className="flex shrink-0 items-center gap-3">
                            <span className="w-20 text-right font-mono text-[13px] text-muted-foreground">{ticketExample(ticket, r.key, 1)}</span>
                            <Input
                              aria-label={`Letra para ${r.label}`}
                              className="h-9 w-16 text-center font-mono text-[15px] font-semibold uppercase"
                              value={letterValues[r.key] ?? ''}
                              maxLength={letterMode === 'two' ? 3 : 2}
                              onChange={(e) => setLetter(r.key, e.target.value)}
                              disabled={!canEdit}
                            />
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </DeskSection>

            <DeskSection title="Formas de registrarse" count={activeIds}>
              <div className="divide-y rounded-md border bg-card">
                {TOTEM_ID_OPTIONS.map((o) => (
                  <ToggleRow key={o.key} label={o.label} hint={o.key === 'anonymous' ? 'Entra sin dejar datos personales.' : o.key === 'dni' ? 'Teclado numérico, 7 u 8 números.' : 'Código de área y número, sin 0 ni 15. Si coincide con un cliente se vincula a su ficha.'} checked={Boolean(settings[o.field])} onChange={(v) => set(o.field, v)} disabled={!canEdit} />
                ))}
              </div>
            </DeskSection>

            <DeskSection title="Motivos de visita" count={activeReasons}>
              <div className="divide-y rounded-md border bg-card">
                {TOTEM_REASONS.map((r) => (
                  <ToggleRow key={r.key} label={r.label} hint={r.hint} checked={Boolean(settings[r.field])} onChange={(v) => set(r.field, v)} disabled={!canEdit} />
                ))}
              </div>
            </DeskSection>

            <DeskSection title="Textos de la pantalla">
              <div className="grid gap-4">
                <TextRow label="Título de bienvenida" value={String(settings.welcomeTitle ?? '')} max={120} onChange={(v) => set('welcomeTitle', v)} disabled={!canEdit} />
                <TextRow label="Subtítulo" value={String(settings.welcomeSubtitle ?? '')} max={160} onChange={(v) => set('welcomeSubtitle', v)} disabled={!canEdit} />
                <TextRow label="Mensaje final" value={String(settings.thankYouMessage ?? '')} max={200} onChange={(v) => set('thankYouMessage', v)} disabled={!canEdit} />
                <div className="grid gap-1.5">
                  <Label htmlFor="totem-idle">Volver al inicio si nadie toca la pantalla (segundos)</Label>
                  <Input id="totem-idle" type="number" min={15} max={300} className="w-32" value={String(settings.idleSeconds ?? 45)} onChange={(e) => set('idleSeconds', Number(e.target.value))} disabled={!canEdit} />
                </div>
              </div>
            </DeskSection>

            <DeskSection title="Pantalla de turnos (TV)" actions={<Link className="text-[13px] underline underline-offset-2" href="/totem/pantalla" target="_blank">Abrir /totem/pantalla</Link>}>
              <p className="mb-3 text-[13px] text-muted-foreground">
                Para un televisor de la sala de espera: muestra quién sigue en la fila y a quién se llamó. Al tocar <b>Llamar</b> en la fila de espera, el código aparece en grande y suena un aviso.
                Abrí <span className="font-mono">/totem/pantalla</span> en el navegador del TV a pantalla completa.
              </p>
              {!settings.showTurnNumber && !settings.boardShowNames && <Notice tone="warn" className="mb-3">El cliente no ve su código (está apagado en Código de turno) y la pantalla no muestra nombres: nadie va a reconocer su turno.</Notice>}
              <div className="divide-y rounded-md border bg-card">
                <ToggleRow label="Pantalla de turnos encendida" hint="Apagada, el TV muestra solo el logo y un saludo." checked={Boolean(settings.boardActive)} onChange={(v) => set('boardActive', v)} disabled={!canEdit} />
                <ToggleRow label="Mostrar nombre" hint="Solo si el cliente lo escribió. Apagado, solo se ven los códigos." checked={Boolean(settings.boardShowNames)} onChange={(v) => set('boardShowNames', v)} disabled={!canEdit} />
                {Boolean(settings.boardShowNames) && (
                  <div className="px-4 py-3">
                    <ChoiceGroup label="Apellido en la pantalla" value={(['hide', 'full'].includes(String(settings.boardSurname)) ? settings.boardSurname : 'initial') as 'hide' | 'initial' | 'full'} onChange={(v) => set('boardSurname', v)} disabled={!canEdit}
                      options={[{ value: 'hide', label: 'Ocultar', hint: 'Marta' }, { value: 'initial', label: 'Inicial', hint: 'Marta G.' }, { value: 'full', label: 'Completo', hint: 'Marta Gómez' }]} />
                  </div>
                )}
                <ToggleRow label="Mostrar qué asesor llama" hint="Ej.: “Te atiende Juan”. Usa el primer nombre del usuario que tocó Llamar." checked={Boolean(settings.boardShowAdvisor)} onChange={(v) => set('boardShowAdvisor', v)} disabled={!canEdit} />
                <ToggleRow label="Sonido y voz al llamar" hint="Un aviso sonoro y el código en voz alta. En el TV hay que tocar una vez “Activar el sonido”." checked={Boolean(settings.boardSound)} onChange={(v) => set('boardSound', v)} disabled={!canEdit} />
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <TextRow label="Título de la pantalla" value={String(settings.boardTitle ?? '')} max={60} onChange={(v) => set('boardTitle', v)} disabled={!canEdit} />
                <div className="grid gap-1.5">
                  <Label htmlFor="board-recent">Minutos que se ven los ya llamados</Label>
                  <Input id="board-recent" type="number" min={5} max={120} className="w-32" value={String(settings.boardRecentMinutes ?? 20)} onChange={(e) => set('boardRecentMinutes', Number(e.target.value))} disabled={!canEdit} />
                </div>
              </div>
            </DeskSection>

            <TotemCallSettings settings={settings} set={set} canEdit={canEdit} />

            {canEdit && (
              <div className="sticky bottom-4 flex flex-wrap items-center justify-end gap-3 rounded-md border bg-background/95 p-3 backdrop-blur">
                <span className="mr-auto text-[13px] text-muted-foreground">{dirty ? 'Hay cambios sin guardar.' : 'Sin cambios.'}</span>
                <Pill variant="plain" disabled={!dirty || saving} onClick={() => setSettings(saved)}>Descartar</Pill>
                <Pill variant="primary" disabled={!dirty || saving} onClick={save}><Save /> {saving ? 'Guardando…' : 'Guardar'}</Pill>
              </div>
            )}
          </div>
        )}
      </div>
    </PageContainer>
  )
}


function RowActions({ visit: v, busy, places, target, setTarget, hint, onAction }: {
  visit: TotemVisitRow
  busy: boolean
  places: TotemLocationRow[]
  target: string
  setTarget: (id: string) => void
  hint: string
  onAction: (action: TotemAction, locationId?: string | null) => void
}) {
  const btn = 'h-9 md:h-7'
  const choose = places.length > 0 && (v.status === 'waiting' || v.status === 'attending')
  return (
    <div className="flex flex-col items-end gap-1.5">
      {choose && (
        <NativeSelect label={v.status === 'waiting' ? 'Llamar a' : 'Siguiente lugar'} value={target} onChange={setTarget} disabled={busy}>
          <option value="">{v.status === 'waiting' ? 'Mi lugar / sin lugar' : 'Siguiente: elegí un lugar'}</option>
          {places.map((l) => <option key={l.id} value={l.id}>{v.status === 'attending' && l.id === v.location?.id ? `${l.name} (acá)` : l.name}</option>)}
        </NativeSelect>
      )}
      {choose && hint && <span className="text-[11px] text-sky-700 dark:text-sky-300">{hint}</span>}
      <div className="flex flex-wrap justify-end gap-2">
        {v.status === 'waiting' && <Pill size="sm" variant="primary" className={btn} disabled={busy} onClick={() => onAction('call', target || null)}>Llamar</Pill>}
        {v.status === 'attending' && <Pill size="sm" className={btn} disabled={busy} onClick={() => onAction('recall')} title="Vuelve a mostrar el código y a anunciarlo en la pantalla de turnos">Volver a llamar</Pill>}
        {v.status === 'attending' && choose && target && target !== v.location?.id && (
          <>
            <Pill size="sm" variant="primary" className={btn} disabled={busy} onClick={() => onAction('call', target)} title="Lo llama ahora al siguiente lugar">Llamar ahí</Pill>
            <Pill size="sm" className={btn} disabled={busy} onClick={() => onAction('transfer', target)} title="Terminó en este punto: queda esperando hasta que lo llamen del siguiente lugar">Pasar a la fila</Pill>
          </>
        )}
        {(v.status === 'waiting' || v.status === 'attending') && <Pill size="sm" className={btn} disabled={busy} onClick={() => onAction('done')}>Atendido</Pill>}
        {v.status === 'waiting' && <Pill size="sm" variant="plain" className={btn} disabled={busy} onClick={() => onAction('left')}>Se fue</Pill>}
        {(v.status === 'done' || v.status === 'left' || v.status === 'attending') && <Pill size="sm" variant="plain" className={btn} disabled={busy} onClick={() => onAction('requeue')}>Volver a la fila</Pill>}
      </div>
    </div>
  )
}
