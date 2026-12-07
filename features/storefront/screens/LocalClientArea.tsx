'use client'
'use no memo'
/* eslint-disable @next/next/no-html-link-for-pages -- en la muestra estática conviene navegar con recarga completa */

import { useEffect, useState } from 'react'
import { LogOut } from 'lucide-react'
import { Container } from '../components/Container'
import { CLUB_PRICE, addPayMethod, cardBrand, cardExpiryOk, cardNumberOk, clientName, closeOtherSessions, creditMonthlyPoints, currentSessionId, defaultPayMethod, finishPasswordReset, isClubMember, leaveClub, listClients, newId, payClubMonth, payMethodLabel, removePayMethod, saveClient, setClubAutoRenew, setDefaultPayMethod, startPasswordReset, type Client } from '../lib/localStore'

const field = 'sf-input mt-2 w-full'
const digits = (v: string) => v.replace(/\D/g, '')
const emailOk = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim())

/** Crear usuario de cliente. Si ya estaba registrado por una venta (mismo DNI y email), activa su cuenta. */
export function ClientSignup({ onBack, onDone }: { onBack: () => void; onDone: (c: Client) => void }) {
  const [f, setF] = useState({ nombre: '', apellido: '', dni: '', email: '', telefono: '', usuario: '', clave: '', clave2: '' })
  const [error, setError] = useState('')
  const set = (patch: Partial<typeof f>) => { setF({ ...f, ...patch }); setError('') }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const dni = digits(f.dni)
    if (!f.nombre.trim() || !f.apellido.trim()) return setError('Completa nombre y apellido.')
    if (dni.length < 7) return setError('El DNI tiene que tener 7 u 8 números.')
    if (!emailOk(f.email)) return setError('Escribe un email válido.')
    if (f.usuario.trim().length < 3) return setError('El usuario tiene que tener al menos 3 caracteres.')
    if (f.clave.length < 4) return setError('La contraseña tiene que tener al menos 4 caracteres.')
    if (f.clave !== f.clave2) return setError('Las contraseñas no coinciden.')
    const clients = listClients()
    if (clients.some((c) => c.usuario?.toLowerCase() === f.usuario.trim().toLowerCase())) return setError('Ese usuario ya existe. Elige otro.')
    const existing = clients.find((c) => c.dni === dni)
    if (existing?.clave) return setError('Ya hay una cuenta con ese DNI. Usa “Olvidé mi usuario o contraseña”.')
    if (existing && existing.email.toLowerCase() !== f.email.trim().toLowerCase()) return setError('Ese DNI ya está registrado con otro email. Escríbenos para revisarlo.')
    const client: Client = existing
      ? { ...existing, usuario: f.usuario.trim(), clave: f.clave, telefono: existing.telefono || f.telefono }
      : { id: newId('CLI').toLowerCase(), nombre: f.nombre.trim(), apellido: f.apellido.trim(), dni, email: f.email.trim(), telefono: f.telefono.trim(), domicilio: '', localidad: '', creado: new Date().toISOString(), usuario: f.usuario.trim(), clave: f.clave }
    saveClient(client)
    onDone(client)
  }

  return (
    <section className="py-14">
      <Container className="max-w-md">
        <form onSubmit={submit} className="elv-pq-panel grid gap-4" noValidate>
          <div><h1 className="sf-display text-[1.6rem]">Crear usuario</h1><p className="sf-muted mt-1 text-[0.9rem]">Con tu usuario entras al Club de la Corona y ves tus compras. Si ya compraste en Elvis, usa el mismo DNI y email.</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="cs-nombre" className="sf-label">Nombre</label><input id="cs-nombre" autoComplete="given-name" value={f.nombre} onChange={(e) => set({ nombre: e.target.value })} className={field} /></div>
            <div><label htmlFor="cs-apellido" className="sf-label">Apellido</label><input id="cs-apellido" autoComplete="family-name" value={f.apellido} onChange={(e) => set({ apellido: e.target.value })} className={field} /></div>
            <div><label htmlFor="cs-dni" className="sf-label">DNI</label><input id="cs-dni" inputMode="numeric" value={f.dni} onChange={(e) => set({ dni: digits(e.target.value).slice(0, 8) })} className={field} /></div>
            <div><label htmlFor="cs-tel" className="sf-label">Teléfono <span className="sf-faint">(opcional)</span></label><input id="cs-tel" inputMode="tel" autoComplete="tel" value={f.telefono} onChange={(e) => set({ telefono: e.target.value })} className={field} /></div>
          </div>
          <div><label htmlFor="cs-email" className="sf-label">Email</label><input id="cs-email" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={(e) => set({ email: e.target.value })} className={field} /></div>
          <div><label htmlFor="cs-user" className="sf-label">Usuario</label><input id="cs-user" autoCapitalize="none" autoComplete="username" value={f.usuario} onChange={(e) => set({ usuario: e.target.value })} className={field} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="cs-pass" className="sf-label">Contraseña</label><input id="cs-pass" type="password" autoComplete="new-password" value={f.clave} onChange={(e) => set({ clave: e.target.value })} className={field} /></div>
            <div><label htmlFor="cs-pass2" className="sf-label">Repetir contraseña</label><input id="cs-pass2" type="password" autoComplete="new-password" value={f.clave2} onChange={(e) => set({ clave2: e.target.value })} className={field} /></div>
          </div>
          {error && <p role="alert" className="text-[0.9rem]" style={{ color: 'var(--sf-warn, #e0a23a)' }}>{error}</p>}
          <button type="submit" className="sf-btn sf-btn-primary min-h-12 w-full rounded-[10px]">Crear usuario</button>
          <button type="button" className="sf-link min-h-11 text-[0.9rem]" onClick={onBack}>Ya tengo usuario: ingresar</button>
        </form>
      </Container>
    </section>
  )
}

/** Recuperar contraseña: se pide un código (en la web real llega por email) y se elige una nueva. */
export function ForgotAccess({ onBack }: { onBack: () => void }) {
  const [id, setId] = useState('')
  const [sent, setSent] = useState<null | { code: string; email: string; staff: boolean }>(null)
  const [f, setF] = useState({ code: '', clave: '', clave2: '' })
  const [msg, setMsg] = useState('')
  const [done, setDone] = useState(false)
  function ask(e: React.FormEvent) {
    e.preventDefault()
    const r = startPasswordReset(digits(id).length >= 7 && !id.includes('@') ? digits(id) : id)
    if (!r) return setMsg('No encontramos una cuenta con ese dato. Revisa lo que escribiste o crea un usuario.')
    setSent(r); setMsg('')
  }
  function reset(e: React.FormEvent) {
    e.preventDefault()
    if (f.clave.length < 4) return setMsg('La contraseña tiene que tener al menos 4 caracteres.')
    if (f.clave !== f.clave2) return setMsg('Las contraseñas no coinciden.')
    const error = finishPasswordReset(f.code, f.clave)
    if (error) return setMsg(error)
    setDone(true)
  }
  return (
    <section className="py-14">
      <Container className="max-w-sm">
        <div className="elv-pq-panel grid gap-4">
          <div><h1 className="sf-display text-[1.6rem]">Recuperar contraseña</h1>
            <p className="sf-muted mt-1 text-[0.9rem]">{done ? 'Listo. Ya puedes ingresar con tu nueva contraseña.' : sent ? 'Escribe el código y elige una contraseña nueva.' : 'Escribe tu usuario, email o DNI y te enviamos un código.'}</p></div>
          {done ? null : !sent ? (
            <form onSubmit={ask} className="grid gap-4">
              <div><label htmlFor="fa-id" className="sf-label">Usuario, email o DNI</label><input id="fa-id" value={id} onChange={(e) => { setId(e.target.value); setMsg('') }} className={field} autoCapitalize="none" autoComplete="username" /></div>
              <button type="submit" className="sf-btn sf-btn-primary min-h-12 w-full rounded-[10px]" disabled={!id.trim()}>Enviarme un código</button>
            </form>
          ) : (
            <form onSubmit={reset} className="grid gap-4">
              <p className="text-[0.9rem]">{sent.email ? <>Te enviamos un código a <strong>{sent.email}</strong>.</> : 'Te enviamos un código.'}</p>
              <p className="elv-demo-note">Versión de muestra: no se envían emails. Tu código es <strong>{sent.code}</strong>.</p>
              <div><label htmlFor="fa-code" className="sf-label">Código</label><input id="fa-code" inputMode="numeric" autoComplete="one-time-code" value={f.code} onChange={(e) => { setF({ ...f, code: digits(e.target.value).slice(0, 6) }); setMsg('') }} className={field} /></div>
              <div><label htmlFor="fa-pass" className="sf-label">Contraseña nueva</label><input id="fa-pass" type="password" autoComplete="new-password" value={f.clave} onChange={(e) => { setF({ ...f, clave: e.target.value }); setMsg('') }} className={field} /></div>
              <div><label htmlFor="fa-pass2" className="sf-label">Repetir contraseña</label><input id="fa-pass2" type="password" autoComplete="new-password" value={f.clave2} onChange={(e) => { setF({ ...f, clave2: e.target.value }); setMsg('') }} className={field} /></div>
              <button type="submit" className="sf-btn sf-btn-primary min-h-12 w-full rounded-[10px]">Guardar contraseña</button>
            </form>
          )}
          {msg && <p role="alert" className="text-[0.9rem]" style={{ color: 'var(--sf-warn, #e0a23a)' }}>{msg}</p>}
          <button type="button" className={done ? 'sf-btn sf-btn-primary min-h-12 w-full rounded-[10px]' : 'sf-link min-h-11 text-[0.9rem]'} onClick={onBack}>{done ? 'Ingresar' : 'Volver a ingresar'}</button>
        </div>
      </Container>
    </section>
  )
}

/** Estado del Club dentro de la cuenta: membresía, puntos y accesos. */
function ClubBox({ client }: { client: Client }) {
  const member = isClubMember(client)
  if (member) creditMonthlyPoints(client)
  const hasta = client.clubHasta ? new Date(client.clubHasta).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''
  return (
    <div className="elv-pq-panel mt-6" style={{ borderColor: '#6b5a2e' }}>
      <p className="font-bold">El Club de la Corona</p>
      {member ? (
        <>
          <p className="sf-muted mt-2 text-[0.9rem]">Miembro activo hasta el {hasta} · <strong style={{ color: '#f6e3a1' }}>{(client.puntos ?? 0).toLocaleString('es-AR')} puntos</strong></p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a href="/rey/club/miembros" className="sf-btn sf-btn-primary min-h-12 rounded-[10px]">Entrar al Club</a>
            <a href="/rey/club/puntos" className="sf-btn sf-btn-outline min-h-12 rounded-[10px]">Mis puntos</a>
          </div>
        </>
      ) : (
        <>
          <p className="sf-muted mt-2 text-[0.9rem]">Juegos, sorteos, rifas, preventa, eventos y puntos para canjear. $ {CLUB_PRICE.toLocaleString('es-AR')} por mes.</p>
          <a href="/rey/club/entrar" className="sf-btn sf-btn-primary mt-4 min-h-12 rounded-[10px]">Hacerme miembro</a>
        </>
      )}
    </div>
  )
}

const fecha = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '')
const fechaHora = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const pesos = (n: number) => `$ ${Math.round(n || 0).toLocaleString('es-AR')}`
type Tab = 'datos' | 'seguridad' | 'pagos-medios' | 'suscripciones' | 'pagos'
const TABS: Array<[Tab, string]> = [['datos', 'Mis datos'], ['seguridad', 'Contraseña y sesiones'], ['pagos-medios', 'Métodos de pago'], ['suscripciones', 'Suscripciones'], ['pagos', 'Historial de pagos']]

/** Área del cliente: el Club, sus datos, seguridad, medios de pago, suscripciones y pagos. */
export function ClientArea({ client: initial, onLogout }: { client: Client; onLogout: () => void }) {
  const [client, setClient] = useState<Client>(initial)
  const [tab, setTab] = useState<Tab>(() => {
    try { const t = window.location.hash.slice(1) as Tab; return TABS.some(([k]) => k === t) ? t : 'datos' } catch { return 'datos' }
  })
  // Guarda y vuelve a dibujar con una copia (los datos viven en la muestra local).
  const update = (fn: (c: Client) => void) => { const c = { ...client }; fn(c); setClient(c) }
  useEffect(() => {
    // Renovación automática del Club: si venció, está activada y hay un medio de pago, se renueva sola.
    const method = defaultPayMethod(client)
    if (client.clubHasta && !isClubMember(client) && client.clubRenovar !== false && method) update((c) => payClubMonth(c, payMethodLabel(method)))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  function go(t: Tab) { setTab(t); try { window.history.replaceState(null, '', `#${t}`) } catch { /* nada */ } }
  return (
    <section className="py-10">
      <Container className="max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="sf-display text-[1.6rem]">Hola, {client.nombre}</h1><p className="sf-muted text-[0.9rem]">Tu cuenta en Elvis</p></div>
          <button type="button" onClick={onLogout} className="sf-btn sf-btn-ghost min-h-11 rounded-[10px]"><LogOut className="size-4" aria-hidden="true" />Salir</button>
        </div>
        <ClubBox client={client} />
        <nav className="elv-acc-tabs mt-6" aria-label="Tu cuenta">
          {TABS.map(([k, label]) => (
            <button key={k} type="button" className="elv-acc-tab" aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}>{label}</button>
          ))}
        </nav>
        <div className="elv-pq-panel mt-4">
          {tab === 'datos' && <PersonalData client={client} onSave={(patch) => update((c) => { Object.assign(c, patch); saveClient(c) })} />}
          {tab === 'seguridad' && <Security client={client} update={update} />}
          {tab === 'pagos-medios' && <PayMethods client={client} update={update} />}
          {tab === 'suscripciones' && <Subscriptions client={client} update={update} goMethods={() => go('pagos-medios')} />}
          {tab === 'pagos' && <PaymentHistory client={client} />}
        </div>
      </Container>
    </section>
  )
}

function Msg({ text }: { text: string }) {
  return text ? <span role="status" className="text-[0.9rem]">{text}</span> : null
}

function PersonalData({ client, onSave }: { client: Client; onSave: (patch: Partial<Client>) => void }) {
  const [f, setF] = useState({ nombre: client.nombre, apellido: client.apellido, email: client.email, telefono: client.telefono, domicilio: client.domicilio, localidad: client.localidad })
  const [msg, setMsg] = useState('')
  const set = (patch: Partial<typeof f>) => { setF({ ...f, ...patch }); setMsg('') }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!f.nombre.trim() || !f.apellido.trim()) return setMsg('Completa nombre y apellido.')
    if (!emailOk(f.email)) return setMsg('Escribe un email válido.')
    const taken = listClients().some((c) => c.id !== client.id && c.email.toLowerCase() === f.email.trim().toLowerCase())
    if (taken) return setMsg('Ese email ya lo usa otra cuenta.')
    onSave({ nombre: f.nombre.trim(), apellido: f.apellido.trim(), email: f.email.trim(), telefono: f.telefono.trim(), domicilio: f.domicilio.trim(), localidad: f.localidad.trim() })
    setMsg('Listo, tus datos se guardaron.')
  }
  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <div><p className="font-bold">Mis datos</p><p className="sf-muted mt-1 text-[0.9rem]">Usuario <b>{client.usuario}</b> · DNI {client.dni} (para cambiar el DNI escríbenos).</p></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label htmlFor="pd-nombre" className="sf-label">Nombre</label><input id="pd-nombre" autoComplete="given-name" value={f.nombre} onChange={(e) => set({ nombre: e.target.value })} className={field} /></div>
        <div><label htmlFor="pd-apellido" className="sf-label">Apellido</label><input id="pd-apellido" autoComplete="family-name" value={f.apellido} onChange={(e) => set({ apellido: e.target.value })} className={field} /></div>
        <div><label htmlFor="pd-email" className="sf-label">Email</label><input id="pd-email" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={(e) => set({ email: e.target.value })} className={field} /></div>
        <div><label htmlFor="pd-tel" className="sf-label">Teléfono</label><input id="pd-tel" inputMode="tel" autoComplete="tel" value={f.telefono} onChange={(e) => set({ telefono: e.target.value })} className={field} /></div>
        <div><label htmlFor="pd-dom" className="sf-label">Domicilio</label><input id="pd-dom" autoComplete="street-address" value={f.domicilio} onChange={(e) => set({ domicilio: e.target.value })} className={field} /></div>
        <div><label htmlFor="pd-loc" className="sf-label">Localidad</label><input id="pd-loc" autoComplete="address-level2" value={f.localidad} onChange={(e) => set({ localidad: e.target.value })} className={field} /></div>
      </div>
      <div className="flex flex-wrap items-center gap-3"><button type="submit" className="sf-btn sf-btn-primary min-h-12 rounded-[10px]">Guardar mis datos</button><Msg text={msg} /></div>
    </form>
  )
}

function Security({ client, update }: { client: Client; update: (fn: (c: Client) => void) => void }) {
  const [pw, setPw] = useState({ actual: '', nueva: '', repetir: '', msg: '' })
  const [msg, setMsg] = useState('')
  const mine = currentSessionId()
  function changePassword(e: React.FormEvent) {
    e.preventDefault()
    if (pw.actual !== client.clave) return setPw({ ...pw, msg: 'La contraseña actual no es correcta.' })
    if (pw.nueva.length < 4) return setPw({ ...pw, msg: 'La nueva contraseña tiene que tener al menos 4 caracteres.' })
    if (pw.nueva !== pw.repetir) return setPw({ ...pw, msg: 'Las contraseñas nuevas no coinciden.' })
    update((c) => { c.clave = pw.nueva; saveClient(c) })
    setPw({ actual: '', nueva: '', repetir: '', msg: 'Listo, tu contraseña se cambió.' })
  }
  const sesiones = client.sesiones ?? []
  const abiertas = sesiones.filter((s) => !s.cerrada && s.id !== mine).length
  return (
    <div className="grid gap-8">
      <form onSubmit={changePassword} className="grid gap-3 sm:grid-cols-3">
        <p className="font-bold sm:col-span-3">Cambiar contraseña</p>
        <div><label htmlFor="ca-actual" className="sf-label">Actual</label><input id="ca-actual" type="password" autoComplete="current-password" value={pw.actual} onChange={(e) => setPw({ ...pw, actual: e.target.value, msg: '' })} className={field} /></div>
        <div><label htmlFor="ca-nueva" className="sf-label">Nueva</label><input id="ca-nueva" type="password" autoComplete="new-password" value={pw.nueva} onChange={(e) => setPw({ ...pw, nueva: e.target.value, msg: '' })} className={field} /></div>
        <div><label htmlFor="ca-rep" className="sf-label">Repetir nueva</label><input id="ca-rep" type="password" autoComplete="new-password" value={pw.repetir} onChange={(e) => setPw({ ...pw, repetir: e.target.value, msg: '' })} className={field} /></div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-3"><button type="submit" className="sf-btn sf-btn-primary min-h-12 rounded-[10px]">Guardar contraseña</button><Msg text={pw.msg} /></div>
      </form>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-bold">Inicios de sesión</p>
          {abiertas > 0 && <button type="button" className="sf-btn sf-btn-ghost min-h-11 rounded-[10px]" onClick={() => { update((c) => closeOtherSessions(c)); setMsg('Se cerraron las demás sesiones.') }}>Cerrar las demás sesiones</button>}
        </div>
        <Msg text={msg} />
        {sesiones.length === 0 ? <p className="sf-muted mt-2 text-[0.9rem]">Todavía no hay ingresos registrados.</p> : (
          <ul className="mt-3 grid">
            {sesiones.map((s) => (
              <li key={s.id} className="elv-acc-row">
                <span><span className="block font-semibold">{s.dispositivo} · {s.navegador}</span><span className="sf-muted block text-[0.85rem]">{fechaHora(s.fecha)}</span></span>
                <span className="sf-chip">{s.id === mine ? 'Este equipo' : s.cerrada ? 'Cerrada' : 'Abierta'}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="sf-faint mt-3 text-[0.8rem]">Si ves un ingreso que no reconoces, cambia la contraseña y cierra las demás sesiones.</p>
      </div>
    </div>
  )
}

function PayMethods({ client, update }: { client: Client; update: (fn: (c: Client) => void) => void }) {
  const [adding, setAdding] = useState<'' | 'tarjeta' | 'mercadopago'>('')
  const [card, setCard] = useState({ numero: '', titular: '', vence: '', cvv: '' })
  const [mpEmail, setMpEmail] = useState(client.email)
  const [msg, setMsg] = useState('')
  const methods = client.metodosPago ?? []
  function addCard(e: React.FormEvent) {
    e.preventDefault()
    if (!cardNumberOk(card.numero)) return setMsg('El número de tarjeta no es válido.')
    if (!card.titular.trim()) return setMsg('Escribe el nombre como figura en la tarjeta.')
    if (!cardExpiryOk(card.vence)) return setMsg('La fecha de vencimiento no es válida (MM/AA).')
    if (!/^\d{3,4}$/.test(card.cvv)) return setMsg('El código de seguridad tiene 3 o 4 números.')
    update((c) => { addPayMethod(c, { tipo: 'tarjeta', numero: card.numero, titular: card.titular, vence: card.vence }) })
    setCard({ numero: '', titular: '', vence: '', cvv: '' }); setAdding(''); setMsg('Tarjeta agregada.')
  }
  function addMp(e: React.FormEvent) {
    e.preventDefault()
    if (!emailOk(mpEmail)) return setMsg('Escribe el email de tu cuenta de Mercado Pago.')
    update((c) => { addPayMethod(c, { tipo: 'mercadopago', email: mpEmail }) })
    setAdding(''); setMsg('Mercado Pago agregado.')
  }
  const expiry = (v: string) => { const d = digits(v).slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d }
  return (
    <div className="grid gap-4">
      <div><p className="font-bold">Métodos de pago</p><p className="sf-muted mt-1 text-[0.9rem]">Se usan para la membresía del Club y otros pagos. De las tarjetas guardamos solo la marca y los últimos 4 números.</p></div>
      {methods.length === 0 ? <p className="sf-muted text-[0.9rem]">Todavía no guardaste ningún método de pago.</p> : (
        <ul className="grid">
          {methods.map((m) => (
            <li key={m.id} className="elv-acc-row">
              <span><span className="block font-semibold">{payMethodLabel(m)}</span><span className="sf-muted block text-[0.85rem]">{m.tipo === 'tarjeta' ? `${m.titular} · vence ${m.vence}` : 'Cuenta de Mercado Pago'}</span></span>
              <span className="flex flex-wrap items-center gap-2">
                {m.predeterminado ? <span className="sf-chip">Predeterminado</span> : <button type="button" className="sf-link min-h-11 text-[0.85rem]" onClick={() => update((c) => setDefaultPayMethod(c, m.id))}>Usar por defecto</button>}
                <button type="button" className="sf-link min-h-11 text-[0.85rem]" onClick={() => { if (window.confirm(`¿Quitar ${payMethodLabel(m)}?`)) update((c) => removePayMethod(c, m.id)) }}>Quitar</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {adding === '' && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="sf-btn sf-btn-outline min-h-11 rounded-[10px]" onClick={() => { setAdding('tarjeta'); setMsg('') }}>Agregar tarjeta</button>
          <button type="button" className="sf-btn sf-btn-outline min-h-11 rounded-[10px]" onClick={() => { setAdding('mercadopago'); setMsg('') }}>Agregar Mercado Pago</button>
        </div>
      )}
      {adding === 'tarjeta' && (
        <form onSubmit={addCard} className="grid gap-3 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2"><label htmlFor="pm-num" className="sf-label">Número de tarjeta {card.numero && <span className="sf-faint">({cardBrand(card.numero)})</span>}</label><input id="pm-num" inputMode="numeric" autoComplete="cc-number" value={card.numero} onChange={(e) => { setCard({ ...card, numero: digits(e.target.value).slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ') }); setMsg('') }} className={field} /></div>
          <div className="sm:col-span-2"><label htmlFor="pm-tit" className="sf-label">Nombre como figura en la tarjeta</label><input id="pm-tit" autoComplete="cc-name" value={card.titular} onChange={(e) => { setCard({ ...card, titular: e.target.value }); setMsg('') }} className={field} /></div>
          <div><label htmlFor="pm-ven" className="sf-label">Vence (MM/AA)</label><input id="pm-ven" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" value={card.vence} onChange={(e) => { setCard({ ...card, vence: expiry(e.target.value) }); setMsg('') }} className={field} /></div>
          <div><label htmlFor="pm-cvv" className="sf-label">Código de seguridad</label><input id="pm-cvv" inputMode="numeric" autoComplete="cc-csc" value={card.cvv} onChange={(e) => { setCard({ ...card, cvv: digits(e.target.value).slice(0, 4) }); setMsg('') }} className={field} /></div>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><button type="submit" className="sf-btn sf-btn-primary min-h-12 rounded-[10px]">Guardar tarjeta</button><button type="button" className="sf-link min-h-11" onClick={() => setAdding('')}>Cancelar</button></div>
          <p className="sf-faint text-[0.8rem] sm:col-span-2">Es una muestra: no se cobra nada. Para probar: 4509 9535 6623 3704.</p>
        </form>
      )}
      {adding === 'mercadopago' && (
        <form onSubmit={addMp} className="grid gap-3" noValidate>
          <div><label htmlFor="pm-mp" className="sf-label">Email de tu cuenta de Mercado Pago</label><input id="pm-mp" type="email" inputMode="email" value={mpEmail} onChange={(e) => { setMpEmail(e.target.value); setMsg('') }} className={field} /></div>
          <div className="flex flex-wrap items-center gap-3"><button type="submit" className="sf-btn sf-btn-primary min-h-12 rounded-[10px]">Vincular Mercado Pago</button><button type="button" className="sf-link min-h-11" onClick={() => setAdding('')}>Cancelar</button></div>
        </form>
      )}
      <Msg text={msg} />
    </div>
  )
}

function Subscriptions({ client, update, goMethods }: { client: Client; update: (fn: (c: Client) => void) => void; goMethods: () => void }) {
  const member = isClubMember(client)
  const renew = client.clubRenovar !== false
  const method = defaultPayMethod(client)
  const [msg, setMsg] = useState('')
  const [leaving, setLeaving] = useState(false)
  if (!client.clubHasta) return (
    <div className="grid gap-3">
      <p className="font-bold">Suscripciones</p>
      <p className="sf-muted text-[0.9rem]">No tienes suscripciones activas.</p>
      <div className="elv-acc-row"><span><span className="block font-semibold">El Club de la Corona</span><span className="sf-muted block text-[0.85rem]">{pesos(CLUB_PRICE)} por mes · juegos, sorteos, rifas, preventa, eventos y puntos</span></span><a href="/rey/club/entrar" className="sf-btn sf-btn-primary min-h-11 rounded-[10px]">Hacerme miembro</a></div>
    </div>
  )
  return (
    <div className="grid gap-4">
      <p className="font-bold">Suscripciones</p>
      <div className="grid gap-3 rounded-[14px] border p-4" style={{ borderColor: 'var(--sf-rule)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">El Club de la Corona</span>
          <span className="sf-chip">{member ? (renew ? 'Activa' : 'Activa hasta el vencimiento') : client.clubCancelado ? 'Dada de baja' : 'Vencida'}</span>
        </div>
        <dl className="grid gap-1 text-[0.9rem] sm:grid-cols-2">
          <div><dt className="sf-muted inline">Precio: </dt><dd className="inline">{pesos(CLUB_PRICE)} por mes</dd></div>
          <div><dt className="sf-muted inline">Miembro desde: </dt><dd className="inline">{fecha(client.clubDesde)}</dd></div>
          <div><dt className="sf-muted inline">{member ? (renew ? 'Próxima renovación: ' : 'Termina el: ') : client.clubCancelado ? 'Terminó el: ' : 'Venció el: '}</dt><dd className="inline">{fecha(client.clubHasta)}</dd></div>
          <div><dt className="sf-muted inline">Se cobra con: </dt><dd className="inline">{method ? payMethodLabel(method) : <button type="button" className="sf-link" onClick={goMethods}>Agregar un método de pago</button>}</dd></div>
        </dl>
        {member && <>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[0.9rem]">
          <input type="checkbox" checked={renew} onChange={(e) => { const on = e.target.checked; update((c) => setClubAutoRenew(c, on)); setMsg(on ? 'Renovación automática activada.' : `Renovación cancelada. Sigues siendo miembro hasta el ${fecha(client.clubHasta)}.`) }} />
          Renovar automáticamente cada mes
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="sf-btn sf-btn-primary min-h-11 rounded-[10px]" onClick={() => { update((c) => payClubMonth(c, method ? payMethodLabel(method) : 'Tarjeta de prueba')); setMsg('Listo: se sumó un mes más a tu membresía.') }}>Pagar un mes por adelantado</button>
          {renew && <button type="button" className="sf-link min-h-11 text-[0.9rem]" onClick={() => { if (window.confirm('¿Cancelar la membresía? Sigues siendo miembro hasta el vencimiento.')) { update((c) => setClubAutoRenew(c, false)); setMsg(`Membresía cancelada. Sigues siendo miembro hasta el ${fecha(client.clubHasta)}.`) } }}>Cancelar membresía</button>}
        </div>
        </>}
        <Msg text={msg} />
      </div>
      {member && (
        <div className="grid gap-3 rounded-[14px] border p-4" style={{ borderColor: 'var(--sf-rule)' }}>
          <p className="font-semibold">Dejar de ser miembro</p>
          {!leaving ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="sf-muted text-[0.9rem]">Termina la membresía hoy: pierdes el acceso al Club y no se cobra más. Los puntos quedan guardados por si vuelves.</span>
              <button type="button" className="sf-btn sf-btn-ghost min-h-11 rounded-[10px]" onClick={() => setLeaving(true)}>Quitar la suscripción</button>
            </div>
          ) : (
            <div className="grid gap-3">
              <p className="text-[0.9rem]">¿Seguro? Vas a dejar de ser miembro ahora mismo{(client.pagos ?? []).length ? ' (en la versión de prueba no hay reintegro)' : ''}.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="sf-btn sf-btn-primary min-h-11 rounded-[10px]" onClick={() => { update((c) => leaveClub(c)); setLeaving(false); setMsg('Ya no eres miembro del Club. Puedes volver cuando quieras.') }}>Sí, dejar de ser miembro</button>
                <button type="button" className="sf-btn sf-btn-ghost min-h-11 rounded-[10px]" onClick={() => setLeaving(false)}>No, seguir en el Club</button>
              </div>
            </div>
          )}
        </div>
      )}
      {!member && <div className="flex flex-wrap items-center gap-3"><span className="sf-muted text-[0.9rem]">Ya no eres miembro.</span><a href="/rey/club/entrar" className="sf-btn sf-btn-primary min-h-11 rounded-[10px]">Volver a ser miembro</a></div>}
    </div>
  )
}

function PaymentHistory({ client }: { client: Client }) {
  const pagos = client.pagos ?? []
  const total = pagos.filter((p) => p.estado === 'aprobado').reduce((sum, p) => sum + p.importe, 0)
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="font-bold">Historial de pagos</p>{pagos.length > 0 && <span className="sf-muted text-[0.85rem]">Total pagado: {pesos(total)}</span>}</div>
      {pagos.length === 0 ? <p className="sf-muted text-[0.9rem]">Todavía no hiciste pagos.</p> : (
        <ul className="grid">
          {pagos.map((p) => (
            <li key={p.id} className="elv-acc-row">
              <span><span className="block font-semibold">{p.concepto}</span><span className="sf-muted block text-[0.85rem]">{fechaHora(p.fecha)} · {p.medio} · Comprobante {p.comprobante}</span></span>
              <span className="text-right"><span className="block font-semibold">{pesos(p.importe)}</span><span className="sf-chip">{p.estado === 'aprobado' ? 'Aprobado' : p.estado === 'reembolsado' ? 'Reembolsado' : 'Rechazado'}</span></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
