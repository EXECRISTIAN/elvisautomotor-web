'use client'
'use no memo'
/* eslint-disable @next/next/no-html-link-for-pages -- en la muestra estática conviene navegar con recarga completa */

import { useState } from 'react'
import { Download, LogOut } from 'lucide-react'
import { Container } from '../components/Container'
import { CLUB_PRICE, clientName, creditMonthlyPoints, finishPasswordReset, isClubMember, listClients, listSales, listSubmissions, newId, saveClient, startPasswordReset, type Client } from '../lib/localStore'

const field = 'sf-input mt-2 w-full'
const money = (n: number) => `$ ${Math.round(n || 0).toLocaleString('es-AR')}`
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

/** Área del cliente: sus datos, compras y contratos. */
export function ClientArea({ client, onLogout }: { client: Client; onLogout: () => void }) {
  const sales = listSales().filter((s) => !s.anulada && (s.clienteId === client.id || (client.dni && s.dni === client.dni)))
  const tel = digits(client.telefono)
  const [pw, setPw] = useState({ actual: '', nueva: '', repetir: '', msg: '' })
  function changePassword(e: React.FormEvent) {
    e.preventDefault()
    if (pw.actual !== client.clave) return setPw({ ...pw, msg: 'La contraseña actual no es correcta.' })
    if (pw.nueva.length < 4) return setPw({ ...pw, msg: 'La nueva contraseña tiene que tener al menos 4 caracteres.' })
    if (pw.nueva !== pw.repetir) return setPw({ ...pw, msg: 'Las contraseñas nuevas no coinciden.' })
    saveClient({ ...client, clave: pw.nueva }); client.clave = pw.nueva
    setPw({ actual: '', nueva: '', repetir: '', msg: 'Listo, tu contraseña se cambió.' })
  }
  const requests = listSubmissions().filter((r) => {
    const d = r.data as Record<string, unknown>
    return String(d.email ?? '').toLowerCase() === client.email.toLowerCase() || (tel.length >= 8 && digits(String(d.phone ?? '')).endsWith(tel.slice(-8))) || (client.dni && String(d.dni ?? '') === client.dni)
  })
  return (
    <section className="py-10">
      <Container className="max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="sf-display text-[1.6rem]">Hola, {client.nombre}</h1><p className="sf-muted text-[0.9rem]">Tu cuenta en Elvis</p></div>
          <button type="button" onClick={onLogout} className="sf-btn sf-btn-ghost min-h-11 rounded-[10px]"><LogOut className="size-4" aria-hidden="true" />Salir</button>
        </div>
        <ClubBox client={client} />
        <div className="elv-pq-panel mt-4">
          <p className="font-bold">Tus datos</p>
          <p className="sf-muted mt-2 text-[0.9rem]">{clientName(client)} · DNI {client.dni} · {client.email}{client.telefono ? ` · ${client.telefono}` : ''}</p>
          <details className="mt-3">
            <summary className="sf-link min-h-11 cursor-pointer text-[0.9rem]">Cambiar mi contraseña</summary>
            <form onSubmit={changePassword} className="mt-3 grid gap-3 sm:grid-cols-3">
              <div><label htmlFor="ca-actual" className="sf-label">Actual</label><input id="ca-actual" type="password" autoComplete="current-password" value={pw.actual} onChange={(e) => setPw({ ...pw, actual: e.target.value, msg: '' })} className={field} /></div>
              <div><label htmlFor="ca-nueva" className="sf-label">Nueva</label><input id="ca-nueva" type="password" autoComplete="new-password" value={pw.nueva} onChange={(e) => setPw({ ...pw, nueva: e.target.value, msg: '' })} className={field} /></div>
              <div><label htmlFor="ca-rep" className="sf-label">Repetir nueva</label><input id="ca-rep" type="password" autoComplete="new-password" value={pw.repetir} onChange={(e) => setPw({ ...pw, repetir: e.target.value, msg: '' })} className={field} /></div>
              <div className="flex flex-wrap items-center gap-3 sm:col-span-3"><button type="submit" className="sf-btn sf-btn-primary min-h-12 rounded-[10px]">Guardar contraseña</button>{pw.msg && <span role="status" className="text-[0.9rem]">{pw.msg}</span>}</div>
            </form>
          </details>
        </div>
        <div className="elv-pq-panel mt-4">
          <p className="font-bold">Tus compras</p>
          {sales.length === 0 ? <p className="sf-muted mt-2">Todavía no tienes compras registradas.</p> : (
            <ul className="mt-3 grid gap-3">
              {sales.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--sf-rule)' }}>
                  <span><span className="block font-semibold">{s.auto}</span><span className="sf-muted block text-[0.85rem]">{s.fecha.split('-').reverse().join('/')} · {money(s.precio)} · {s.formaPago}</span></span>
                  {s.contrato ? <a className="sf-btn sf-btn-outline min-h-11 rounded-[10px]" href={s.contrato.url} download={s.contrato.nombre} target="_blank" rel="noreferrer"><Download className="size-4" aria-hidden="true" />Contrato</a> : <span className="sf-faint text-[0.85rem]">Contrato pendiente</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="elv-pq-panel mt-4">
          <p className="font-bold">Tus consultas</p>
          {requests.length === 0 ? <p className="sf-muted mt-2">No encontramos consultas con tu email o teléfono.</p> : (
            <ul className="mt-3 grid gap-2">
              {requests.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 text-[0.9rem]" style={{ borderColor: 'var(--sf-rule)' }}>
                  <span>{r.label}<span className="sf-muted block text-[0.8rem]">{new Date(r.createdAt).toLocaleDateString('es-AR')}</span></span>
                  <span className="sf-chip">{r.status === 'nueva' ? 'Recibida' : r.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Container>
    </section>
  )
}
