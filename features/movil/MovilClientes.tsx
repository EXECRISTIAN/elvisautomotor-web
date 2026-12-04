'use client'

import { useMemo, useState } from 'react'
import { AlertTriangle, Check, CloudOff, Mail, MessageCircle, Pencil, Phone, Plus, Search } from 'lucide-react'

import {
  BUDGET_RANGES, budgetLabel, leadStatus, sourceLabel, STAFF_LEAD_SOURCES, TIMEFRAMES, timeframeLabel,
} from '@/features/platform/crm/lib/leadOptions'

import {
  CLOSED, dayBucket, fold, fromLocalInput, fullName, INTERACTION_TYPES, label, LEAD_TRANSITIONS, LOST_REASONS,
  OUTCOMES, phoneLinks, toLocalInput, when, type Person,
} from './people'
import type { StoredChange } from './db'
import { discardChange, newId, queue, retryChange, type MovilSettings } from './sync'
import type { LeadForm, MCustomer, MLead, MReference, MViewer } from './types'

const TONE_CLASS: Record<string, string> = { ok: 't-ok', warn: 't-warn', bad: 't-bad', info: 't-info', accent: 't-accent', idle: '' }

function StatusPill({ status }: { status: string }) {
  const s = leadStatus(status)
  return <span className={`mv-pill ${TONE_CLASS[s.tone] || ''}`}>{s.label}</span>
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?'

/* ================================================================== lista */

type Filter = 'all' | 'open' | 'new' | 'pending'

export function ClientList({ people, viewer, settings, pendingKeys, selected, onOpen, onScope }: {
  people: Person[]
  viewer: MViewer | null
  settings: MovilSettings
  pendingKeys: Set<string>
  selected?: string
  onOpen: (key: string) => void
  onScope: (scope: 'mine' | 'all') => void
}) {
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [limit, setLimit] = useState(80)
  const scoped = settings.scope === 'mine' && viewer ? people.filter((p) => p.mine) : people
  const shown = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean)
    const digits = q.replace(/\D/g, '')
    return scoped.filter((p) => {
      if (filter === 'open' && !p.openLeads) return false
      if (filter === 'new' && !p.leads.some((l) => l.status === 'new')) return false
      if (filter === 'pending' && !pendingKeys.has(p.key)) return false
      if (!words.length) return true
      const hay = fold(`${p.name} ${p.email} ${p.leads.map((l) => l.interestedVehicle?.label || '').join(' ')}`)
      if (digits.length >= 3 && p.phone.replace(/\D/g, '').includes(digits)) return true
      return words.every((w) => hay.includes(w))
    })
  }, [scoped, q, filter, pendingKeys])

  return (
    <div className="mv-wrap">
      <label className="mv-search">
        <Search />
        <input type="search" inputMode="search" placeholder="Buscar por nombre, teléfono, email o auto" value={q} onChange={(e) => { setQ(e.target.value); setLimit(80) }} aria-label="Buscar clientes" />
      </label>
      <div className="mv-chips" role="group" aria-label="Filtros">
        {viewer && (
          <button type="button" className={`mv-chip${settings.scope === 'mine' ? ' is-on' : ''}`} onClick={() => onScope(settings.scope === 'mine' ? 'all' : 'mine')}>
            {settings.scope === 'mine' ? '👤 Solo míos' : '👥 Todo el equipo'}
          </button>
        )}
        {([['all', 'Cualquier estado'], ['open', 'Con consulta abierta'], ['new', 'Nuevas'], ['pending', 'Sin enviar']] as const).map(([value, text]) => (
          <button key={value} type="button" className={`mv-chip${filter === value ? ' is-on' : ''}`} onClick={() => setFilter(value)}>{text}</button>
        ))}
      </div>
      <p className="mv-count">{shown.length === 1 ? '1 cliente' : `${shown.length} clientes`}</p>
      {shown.length === 0 ? (
        <div className="mv-empty">{people.length === 0 ? 'Todavía no hay clientes guardados en el teléfono.' : 'No hay clientes con esa búsqueda.'}</div>
      ) : (
        <div className="mv-list">
          {shown.slice(0, limit).map((p) => {
            const lead = p.leads.find((l) => !CLOSED.includes(l.status)) || p.leads[0]
            return (
              <button key={p.key} type="button" className={`mv-row${selected === p.key ? ' is-sel' : ''}`} aria-current={selected === p.key ? 'true' : undefined} onClick={() => onOpen(p.key)}>
                <span className="mv-avatar" aria-hidden>{initials(p.name)}</span>
                <span className="mv-row-main">
                  <span className="mv-row-name">{p.name}</span>
                  <span className="mv-row-sub">{[p.phone, lead?.interestedVehicle?.label].filter(Boolean).join(' · ') || p.email || 'Sin datos de contacto'}</span>
                </span>
                <span className="mv-row-side">
                  {lead ? <StatusPill status={lead.status} /> : <span>Sin consultas</span>}
                  <span>{pendingKeys.has(p.key) ? <><CloudOff size={12} /> sin enviar</> : when(p.activity)}</span>
                </span>
              </button>
            )
          })}
        </div>
      )}
      {shown.length > limit && <p className="mv-count"><button type="button" className="mv-btn is-block" onClick={() => setLimit(limit + 200)}>Ver más</button></p>}
    </div>
  )
}

/* ================================================================== pendientes */

type Due = { key: string; personKey: string; name: string; text: string; at: string; kind: 'task' | 'follow'; lead: MLead; taskId?: string }

export function Pendientes({ people, onOpen }: { people: Person[]; onOpen: (key: string) => void }) {
  const items = useMemo(() => {
    const out: Due[] = []
    const weekAgo = new Date().getTime() - 7 * 86_400_000
    for (const p of people) {
      for (const lead of p.leads) {
        if (CLOSED.includes(lead.status)) continue
        for (const t of lead.tasks) if (!t.completed && t.dueDate) out.push({ key: `t${t.id}`, personKey: p.key, name: p.name, text: t.title || 'Tarea', at: t.dueDate, kind: 'task', lead, taskId: t.id })
        // Último seguimiento pedido para esta consulta (si no hubo contacto después).
        const last = lead.interactions.find((i) => i.followUpDate)
        if (last?.followUpDate && Date.parse(last.followUpDate) > weekAgo && !(lead.lastContact && Date.parse(lead.lastContact) > Date.parse(last.date || '') + 60_000)) {
          out.push({ key: `f${last.id}`, personKey: p.key, name: p.name, text: `Volver a contactar${last.notes ? `: ${last.notes}` : ''}`, at: last.followUpDate, kind: 'follow', lead })
        }
        if (lead.status === 'new' && !lead.interactions.length) out.push({ key: `n${lead.id}`, personKey: p.key, name: p.name, text: 'Consulta nueva sin contactar', at: lead.createdAt, kind: 'follow', lead })
      }
    }
    return out.sort((a, b) => a.at.localeCompare(b.at))
  }, [people])
  const groups = [
    { id: 'overdue', title: 'Atrasados' },
    { id: 'today', title: 'Hoy' },
    { id: 'upcoming', title: 'Próximos' },
  ].map((g) => ({ ...g, items: items.filter((i) => dayBucket(i.at) === g.id) }))

  if (!items.length) return <div className="mv-wrap"><div className="mv-empty">No hay tareas ni seguimientos pendientes en tus clientes. 🎉</div></div>
  return (
    <div className="mv-wrap">
      {groups.filter((g) => g.items.length).map((g) => (
        <section key={g.id}>
          <p className="mv-count">{g.title} · {g.items.length}</p>
          <div className="mv-list">
            {g.items.map((i) => (
              <div key={i.key} className="mv-row" style={{ cursor: 'default' }}>
                {i.kind === 'task' && i.taskId ? (
                  <button type="button" className="mv-check" aria-label="Marcar como hecha"
                    onClick={() => void completeTask(i.lead, i.taskId!)} />
                ) : <span className="mv-avatar" aria-hidden style={{ width: 26, height: 26, fontSize: 11 }}>{initials(i.name)}</span>}
                <button type="button" className="mv-row-main" style={{ border: 0, background: 'none', textAlign: 'left', padding: 0, cursor: 'pointer' }} onClick={() => onOpen(i.personKey)}>
                  <span className="mv-row-name">{i.name}</span>
                  <span className="mv-row-sub">{i.text}</span>
                </button>
                <span className="mv-row-side"><span className={g.id === 'overdue' ? 'mv-err' : ''}>{when(i.at)}</span></span>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

async function completeTask(lead: MLead, taskId: string) {
  await queue({ kind: 'task.complete', payload: { taskId, leadId: lead.id } }, {
    lead: { ...lead, tasks: lead.tasks.map((t) => (t.id === taskId ? { ...t, completed: true, completedDate: new Date().toISOString() } : t)) },
  })
}

/* ================================================================== ficha */

type Sheet =
  | { kind: 'contact' }
  | { kind: 'lead'; lead: MLead | null }
  | { kind: 'contacted'; lead: MLead }
  | { kind: 'status'; lead: MLead }
  | { kind: 'task'; lead: MLead }
  | null

export function PersonDetail({ person, viewer, reference, changes, onSheet }: {
  person: Person
  viewer: MViewer | null
  reference: MReference | null
  changes: StoredChange[]
  onSheet: (open: boolean) => void
}) {
  const [sheet, setSheetState] = useState<Sheet>(null)
  const setSheet = (s: Sheet) => { setSheetState(s); onSheet(Boolean(s)) }
  const links = person.phone ? phoneLinks(person.phone) : null
  const c = person.customer
  const ids = new Set([c?.id, ...person.leads.map((l) => l.id)].filter(Boolean) as string[])
  const mine = changes.filter((ch) => {
    const p = ch.payload as Record<string, unknown>
    return ids.has(p.leadId as string) || ids.has(p.customerId as string) || ids.has(p.tmpId as string)
  })
  const canEdit = viewer?.canManageLeads !== false

  return (
    <div className="mv-wrap">
      <div className="mv-hero">
        <span className="mv-avatar" aria-hidden>{initials(person.name)}</span>
        <div style={{ minWidth: 0 }}>
          <h1>{person.name}</h1>
          <p>{person.leads.length ? `${person.leads.length === 1 ? '1 consulta' : `${person.leads.length} consultas`} · ${when(person.activity)}` : 'Sin consultas'}{c?.household ? ` · Grupo: ${c.household}` : ''}</p>
        </div>
      </div>

      <div className="mv-actions">
        <a className="mv-action" href={links?.tel} aria-disabled={!links}><Phone />Llamar</a>
        <a className="mv-action" href={links?.whatsapp} target="_blank" rel="noreferrer" aria-disabled={!links}><MessageCircle />WhatsApp</a>
        <a className="mv-action" href={person.email ? `mailto:${person.email}` : undefined} aria-disabled={!person.email}><Mail />Email</a>
      </div>

      {mine.map((ch) => <ChangeNotice key={ch.seq} change={ch} />)}

      <section className="mv-card">
        <h2>Contacto {c && !c.id.startsWith('tmp_') && canEdit && <button type="button" className="mv-btn is-small" onClick={() => setSheet({ kind: 'contact' })}><Pencil size={15} /> Editar</button>}</h2>
        <dl className="mv-facts">
          <dt>Teléfono</dt><dd>{person.phone || '—'}</dd>
          <dt>Email</dt><dd>{person.email || '—'}</dd>
          {c?.preferredChannel && c.preferredChannel !== 'none' && <><dt>Prefiere</dt><dd>{label([{ value: 'email', label: 'Email' }, { value: 'sms', label: 'Mensajes' }, { value: 'phone', label: 'Llamadas' }, { value: 'none', label: 'No contactar' }], c.preferredChannel)}</dd></>}
        </dl>
      </section>

      {person.leads.map((lead) => (
        <LeadCard key={lead.id} lead={lead} canEdit={canEdit} onSheet={setSheet} />
      ))}

      {canEdit && (
        <button type="button" className="mv-btn is-block" onClick={() => setSheet({ kind: 'lead', lead: null })}><Plus size={18} /> Nueva consulta para este cliente</button>
      )}

      {sheet && (
        <SheetView onClose={() => setSheet(null)} title={
          sheet.kind === 'contact' ? 'Editar contacto'
            : sheet.kind === 'lead' ? (sheet.lead ? 'Editar consulta' : 'Nueva consulta')
              : sheet.kind === 'contacted' ? 'Registrar contacto'
                : sheet.kind === 'status' ? 'Cambiar estado' : 'Nueva tarea'
        }>
          {sheet.kind === 'contact' && c && <ContactForm customer={c} onDone={() => setSheet(null)} />}
          {sheet.kind === 'lead' && <LeadEditor lead={sheet.lead} person={person} viewer={viewer} reference={reference} onDone={() => setSheet(null)} />}
          {sheet.kind === 'contacted' && <ContactedForm lead={sheet.lead} viewer={viewer} onDone={() => setSheet(null)} />}
          {sheet.kind === 'status' && <StatusForm lead={sheet.lead} onDone={() => setSheet(null)} />}
          {sheet.kind === 'task' && <TaskForm lead={sheet.lead} viewer={viewer} onDone={() => setSheet(null)} />}
        </SheetView>
      )}
    </div>
  )
}

const CHANGE_TEXT: Record<string, string> = {
  'customer.contact': 'Cambio de datos de contacto',
  'lead.create': 'Consulta nueva',
  'lead.details': 'Cambio en la consulta',
  'lead.status': 'Cambio de estado',
  'lead.interaction': 'Contacto registrado',
  'task.create': 'Tarea nueva',
  'task.complete': 'Tarea hecha',
}

function ChangeNotice({ change }: { change: StoredChange }) {
  if (change.state === 'rejected') {
    return (
      <div className="mv-banner is-bad" role="alert">
        <AlertTriangle size={18} style={{ flex: 'none', marginTop: 2 }} />
        <div>
          <b>{CHANGE_TEXT[change.kind]}: no se guardó en el sistema</b>
          {change.message}
          <div className="mv-btns">
            <button type="button" className="mv-btn is-small" onClick={() => void retryChange(change)}>Reintentar</button>
            <button type="button" className="mv-btn is-small is-danger" onClick={() => void discardChange(change.seq!)}>Descartar</button>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="mv-banner is-warn">
      <CloudOff size={18} style={{ flex: 'none', marginTop: 2 }} />
      <div><b>{CHANGE_TEXT[change.kind]}: guardado en el teléfono</b>Se envía solo al sistema cuando haya conexión.</div>
    </div>
  )
}

function LeadCard({ lead, canEdit, onSheet }: { lead: MLead; canEdit: boolean; onSheet: (s: Sheet) => void }) {
  const open = !CLOSED.includes(lead.status)
  const tasks = lead.tasks.filter((t) => !t.completed || (t.completedDate && new Date().getTime() - Date.parse(t.completedDate) < 3 * 86_400_000))
  return (
    <section className="mv-card">
      <h2>
        <span>{lead.interestedVehicle?.label || 'Consulta'}{lead.id.startsWith('tmp_') && <small style={{ color: 'var(--warn)', fontWeight: 500 }}> · sin enviar</small>}</span>
        <StatusPill status={lead.status} />
      </h2>
      <dl className="mv-facts">
        <dt>Origen</dt><dd>{sourceLabel(lead.source)}</dd>
        {lead.budgetRange && <><dt>Presupuesto</dt><dd>{budgetLabel(lead.budgetRange)}</dd></>}
        {lead.timeframe && <><dt>Plazo</dt><dd>{timeframeLabel(lead.timeframe)}</dd></>}
        {lead.tradeInVehicle && <><dt>Entrega</dt><dd>{lead.tradeInVehicle}</dd></>}
        <dt>Vendedor</dt><dd>{lead.assignedTo?.name || 'Sin asignar'}</dd>
        <dt>Creada</dt><dd>{when(lead.createdAt)}</dd>
        {lead.status === 'closed-lost' && lead.lostReasonCode && <><dt>Motivo</dt><dd>{label(LOST_REASONS, lead.lostReasonCode)}</dd></>}
      </dl>
      {lead.notes && <p className="mv-note">{lead.notes}</p>}

      {canEdit && open && (
        <div className="mv-btns" style={{ marginTop: 12 }}>
          <button type="button" className="mv-btn is-small is-primary" onClick={() => onSheet({ kind: 'contacted', lead })}>Registrar contacto</button>
          <button type="button" className="mv-btn is-small" onClick={() => onSheet({ kind: 'status', lead })}>Cambiar estado</button>
          <button type="button" className="mv-btn is-small" onClick={() => onSheet({ kind: 'task', lead })}>Tarea</button>
          <button type="button" className="mv-btn is-small" onClick={() => onSheet({ kind: 'lead', lead })} aria-label="Editar consulta"><Pencil size={15} /></button>
        </div>
      )}

      {tasks.length > 0 && (
        <>
          <h3>Tareas</h3>
          {tasks.map((t) => (
            <div key={t.id} className={`mv-task${t.completed ? ' is-done' : ''}`}>
              <button type="button" className={`mv-check${t.completed ? ' is-on' : ''}`} disabled={t.completed || !canEdit} aria-label={t.completed ? 'Hecha' : 'Marcar como hecha'}
                onClick={() => void completeTask(lead, t.id)}>{t.completed && <Check size={16} />}</button>
              <div><span className="mv-task-title">{t.title}</span><small>{t.dueDate ? when(t.dueDate) : 'Sin fecha'}{t.assignedTo?.name ? ` · ${t.assignedTo.name}` : ''}</small></div>
            </div>
          ))}
        </>
      )}

      {lead.interactions.length > 0 && (
        <>
          <h3>Historial</h3>
          <ul className="mv-timeline">
            {lead.interactions.slice(0, 8).map((i) => (
              <li key={i.id} className={i.id.startsWith('tmp_') ? 'is-pending' : ''}>
                <b>{label(INTERACTION_TYPES, i.interactionType)}</b>{i.outcome ? ` · ${label(OUTCOMES, i.outcome)}` : ''}
                {i.notes && i.notes !== '-' && <div>{i.notes}</div>}
                <small>{when(i.date)}{i.performedBy ? ` · ${i.performedBy}` : ''}{i.followUpDate ? ` · volver a contactar ${when(i.followUpDate)}` : ''}</small>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

/* ================================================================== formularios */

function SheetView({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="mv-sheet-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="mv-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
        <button type="button" className="mv-btn is-block" style={{ marginTop: 10 }} onClick={onClose}>Cancelar</button>
      </div>
    </div>
  )
}

function Field({ label: text, children }: { label: string; children: React.ReactNode }) {
  return <label className="mv-field"><span>{text}</span>{children}</label>
}

function ContactForm({ customer, onDone }: { customer: MCustomer; onDone: () => void }) {
  const [f, setF] = useState({ firstName: customer.firstName, lastName: customer.lastName, primaryEmail: customer.primaryEmail || '', primaryPhone: customer.primaryPhone || '' })
  const [err, setErr] = useState('')
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!f.firstName.trim() || !f.lastName.trim()) { setErr('Nombre y apellido son obligatorios.'); return }
    await queue({ kind: 'customer.contact', base: customer.updatedAt, payload: { customerId: customer.id, ...f } }, { customer: { ...customer, ...f } })
    onDone()
  }
  return (
    <form className="mv-form" onSubmit={(e) => void save(e)}>
      <div className="mv-row2">
        <Field label="Nombre"><input value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} autoComplete="off" /></Field>
        <Field label="Apellido"><input value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} autoComplete="off" /></Field>
      </div>
      <Field label="Celular"><input type="tel" inputMode="tel" value={f.primaryPhone} onChange={(e) => setF({ ...f, primaryPhone: e.target.value })} /></Field>
      <Field label="Email"><input type="email" inputMode="email" value={f.primaryEmail} onChange={(e) => setF({ ...f, primaryEmail: e.target.value })} /></Field>
      {err && <p className="mv-err">{err}</p>}
      <button type="submit" className="mv-btn is-primary is-block">Guardar</button>
    </form>
  )
}

const emptyLead = (person?: Person | null): LeadForm => ({
  firstName: person?.customer?.firstName || '', lastName: person?.customer?.lastName || '',
  email: person?.email || '', phone: person?.phone || '', source: 'walk-in', budgetRange: '', timeframe: '', tradeInVehicle: '', notes: '', interestedVehicleId: '',
})

/** Alta de cliente / consulta nueva, o edición de una consulta. */
export function LeadEditor({ lead, person, viewer, reference, onDone }: {
  lead: MLead | null
  person: Person | null
  viewer: MViewer | null
  reference: MReference | null
  onDone: (personKey?: string) => void
}) {
  const [f, setF] = useState<LeadForm>(lead ? {
    firstName: lead.firstName, lastName: lead.lastName, email: lead.email || '', phone: lead.phone || '', source: lead.source || 'walk-in',
    budgetRange: lead.budgetRange || '', timeframe: lead.timeframe || '', tradeInVehicle: lead.tradeInVehicle || '', notes: lead.notes || '',
    interestedVehicleId: lead.interestedVehicle?.id || '',
  } : emptyLead(person))
  const rooftops = reference?.rooftops || []
  const [rooftopId, setRooftopId] = useState(person?.customer?.rooftopId || rooftops[0]?.id || '')
  const [err, setErr] = useState('')
  const vehicles = (reference?.vehicles || []).filter((v) => !rooftopId || !v.rooftopId || v.rooftopId === rooftopId)
  const set = (k: keyof LeadForm, v: string) => setF({ ...f, [k]: v })

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!f.firstName.trim() || !f.lastName.trim()) { setErr('Nombre y apellido son obligatorios.'); return }
    if (!f.phone.trim() && !f.email.trim()) { setErr('Poné al menos un celular o un email.'); return }
    const vehicle = reference?.vehicles.find((v) => v.id === f.interestedVehicleId)
    const now = new Date().toISOString()
    if (lead) {
      await queue({ kind: 'lead.details', base: lead.updatedAt, payload: { ...f, leadId: lead.id } }, {
        lead: { ...lead, ...f, interestedVehicle: vehicle ? { id: vehicle.id, label: vehicle.label } : null },
      })
      onDone()
      return
    }
    if (!rooftopId) { setErr('Falta descargar los datos del sistema. Conectate a internet una vez.'); return }
    const tmpId = newId('tmp_')
    const local: MLead = {
      id: tmpId, customerId: person?.customer?.id || null, rooftopId, ...f,
      email: f.email || null, phone: f.phone || null, budgetRange: f.budgetRange || null, timeframe: f.timeframe || null,
      tradeInVehicle: f.tradeInVehicle || null, notes: f.notes || null, status: 'new', lostReasonCode: null,
      interestedVehicle: vehicle ? { id: vehicle.id, label: vehicle.label } : null,
      assignedTo: viewer ? { id: viewer.id, name: viewer.name } : null,
      lastContact: null, createdAt: now, updatedAt: now, interactions: [], tasks: [],
    }
    await queue({ kind: 'lead.create', payload: { ...f, tmpId, rooftopId } }, { lead: local })
    onDone(person ? person.key : `l:${tmpId}`)
  }

  return (
    <form className="mv-form" onSubmit={(e) => void save(e)}>
      <div className="mv-row2">
        <Field label="Nombre"><input value={f.firstName} onChange={(e) => set('firstName', e.target.value)} autoComplete="off" autoCapitalize="words" /></Field>
        <Field label="Apellido"><input value={f.lastName} onChange={(e) => set('lastName', e.target.value)} autoComplete="off" autoCapitalize="words" /></Field>
      </div>
      <Field label="Celular"><input type="tel" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="11 2345-6789" /></Field>
      <Field label="Email"><input type="email" inputMode="email" value={f.email} onChange={(e) => set('email', e.target.value)} /></Field>
      {!lead && rooftops.length > 1 && (
        <Field label="Sucursal"><select value={rooftopId} onChange={(e) => setRooftopId(e.target.value)}>{rooftops.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
      )}
      <Field label="Cómo llegó"><select value={f.source} onChange={(e) => set('source', e.target.value)}>
        {(lead?.source === 'website' ? [{ value: 'website', label: 'Sitio web' }, ...STAFF_LEAD_SOURCES] : STAFF_LEAD_SOURCES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select></Field>
      <Field label="Auto que le interesa"><select value={f.interestedVehicleId} onChange={(e) => set('interestedVehicleId', e.target.value)}>
        <option value="">Sin elegir</option>
        {vehicles.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
      </select></Field>
      <div className="mv-row2">
        <Field label="Presupuesto"><select value={f.budgetRange} onChange={(e) => set('budgetRange', e.target.value)}><option value="">—</option>{BUDGET_RANGES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
        <Field label="Cuándo"><select value={f.timeframe} onChange={(e) => set('timeframe', e.target.value)}><option value="">—</option>{TIMEFRAMES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
      </div>
      <Field label="Auto que entrega (opcional)"><input value={f.tradeInVehicle} onChange={(e) => set('tradeInVehicle', e.target.value)} placeholder="Ej.: Gol Trend 2016" /></Field>
      <Field label="Notas"><textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
      {err && <p className="mv-err">{err}</p>}
      <button type="submit" className="mv-btn is-primary is-block">{lead ? 'Guardar cambios' : 'Guardar cliente'}</button>
      {!lead && <p style={{ margin: 0, fontSize: '.82em', color: 'var(--mute)' }}>Si ya existe un cliente con ese celular o email, el sistema le suma la consulta en lugar de duplicarlo.</p>}
    </form>
  )
}

function ContactedForm({ lead, viewer, onDone }: { lead: MLead; viewer: MViewer | null; onDone: () => void }) {
  const [type, setType] = useState('phone')
  const [outcome, setOutcome] = useState('')
  const [notes, setNotes] = useState('')
  const [follow, setFollow] = useState('')
  const quick = (days: number) => { const d = new Date(Date.now() + days * 86_400_000); d.setHours(10, 0, 0, 0); setFollow(toLocalInput(d)) }
  async function save(e: React.FormEvent) {
    e.preventDefault()
    const now = new Date().toISOString()
    const followUpDate = fromLocalInput(follow)
    await queue({ kind: 'lead.interaction', payload: { leadId: lead.id, interactionType: type, outcome: outcome || undefined, notes: notes.trim() || '-', date: now, followUpDate } }, {
      lead: {
        ...lead, lastContact: now, ...(lead.status === 'new' ? { status: 'contacted' } : {}),
        interactions: [{ id: newId('tmp_'), interactionType: type, outcome: outcome || null, notes: notes.trim() || null, date: now, followUpDate: followUpDate || null, performedBy: viewer?.name || null }, ...lead.interactions],
      },
    })
    onDone()
  }
  return (
    <form className="mv-form" onSubmit={(e) => void save(e)}>
      <div className="mv-chips" role="group" aria-label="Cómo fue el contacto">
        {INTERACTION_TYPES.map((o) => <button key={o.value} type="button" className={`mv-chip${type === o.value ? ' is-on' : ''}`} onClick={() => setType(o.value)}>{o.label}</button>)}
      </div>
      <Field label="Resultado"><select value={outcome} onChange={(e) => setOutcome(e.target.value)}>{OUTCOMES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
      <Field label="Qué se habló"><textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej.: quiere financiar en 24 cuotas, vuelve el sábado" /></Field>
      <Field label="Volver a contactar">
        <input type="datetime-local" value={follow} onChange={(e) => setFollow(e.target.value)} />
      </Field>
      <div className="mv-chips">
        <button type="button" className="mv-chip" onClick={() => quick(1)}>Mañana</button>
        <button type="button" className="mv-chip" onClick={() => quick(3)}>En 3 días</button>
        <button type="button" className="mv-chip" onClick={() => quick(7)}>En una semana</button>
        {follow && <button type="button" className="mv-chip" onClick={() => setFollow('')}>Sin seguimiento</button>}
      </div>
      <button type="submit" className="mv-btn is-primary is-block">Guardar</button>
    </form>
  )
}

function StatusForm({ lead, onDone }: { lead: MLead; onDone: () => void }) {
  const options = LEAD_TRANSITIONS[lead.status] || []
  const [to, setTo] = useState(options[0] || '')
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [err, setErr] = useState('')
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!to) return
    if (to === 'closed-lost' && !reason) { setErr('Elegí el motivo.'); return }
    await queue({ kind: 'lead.status', payload: { leadId: lead.id, toStatus: to, ...(to === 'closed-lost' ? { lostReasonCode: reason, lostReasonDetails: details } : {}) } }, {
      lead: { ...lead, status: to, lostReasonCode: to === 'closed-lost' ? reason : null },
    })
    onDone()
  }
  if (!options.length) return <p>Esta consulta ya está cerrada.</p>
  return (
    <form className="mv-form" onSubmit={(e) => void save(e)}>
      <p style={{ margin: 0 }}>Ahora: <StatusPill status={lead.status} /></p>
      <div className="mv-chips" style={{ flexWrap: 'wrap' }}>
        {options.map((o) => <button key={o} type="button" className={`mv-chip${to === o ? ' is-on' : ''}`} onClick={() => setTo(o)}>{leadStatus(o).label}</button>)}
      </div>
      {to === 'closed-lost' && (
        <>
          <Field label="Motivo"><select value={reason} onChange={(e) => setReason(e.target.value)}><option value="">Elegí…</option>{LOST_REASONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
          <Field label="Detalle (opcional)"><input value={details} onChange={(e) => setDetails(e.target.value)} /></Field>
        </>
      )}
      {err && <p className="mv-err">{err}</p>}
      <button type="submit" className="mv-btn is-primary is-block">Cambiar a {leadStatus(to).label}</button>
    </form>
  )
}

function TaskForm({ lead, viewer, onDone }: { lead: MLead; viewer: MViewer | null; onDone: () => void }) {
  const [title, setTitle] = useState('')
  const [due, setDue] = useState(() => { const d = new Date(Date.now() + 86_400_000); d.setHours(10, 0, 0, 0); return toLocalInput(d) })
  const [priority, setPriority] = useState('medium')
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    const dueDate = fromLocalInput(due)
    await queue({ kind: 'task.create', payload: { leadId: lead.id, title: title.trim(), dueDate, priority } }, {
      lead: { ...lead, tasks: [...lead.tasks, { id: newId('tmp_'), title: title.trim(), description: null, priority, dueDate: dueDate || null, completed: false, completedDate: null, assignedTo: viewer ? { id: viewer.id, name: viewer.name } : null }] },
    })
    onDone()
  }
  return (
    <form className="mv-form" onSubmit={(e) => void save(e)}>
      <Field label="Qué hay que hacer"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej.: mandar cotización del usado" autoFocus /></Field>
      <Field label="Para cuándo"><input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
      <Field label="Prioridad"><select value={priority} onChange={(e) => setPriority(e.target.value)}>
        <option value="low">Baja</option><option value="medium">Normal</option><option value="high">Alta</option><option value="urgent">Urgente</option>
      </select></Field>
      <button type="submit" className="mv-btn is-primary is-block" disabled={!title.trim()}>Guardar tarea</button>
    </form>
  )
}

export { fullName }
