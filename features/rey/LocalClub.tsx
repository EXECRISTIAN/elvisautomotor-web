'use client'
/* eslint-disable @next/next/no-html-link-for-pages -- en la muestra estática conviene navegar con recarga completa */

import { useEffect, useState } from 'react'

import {
  CLUB_PRICE, POINTS_PER_MONTH, addPayMethod, awardPoints, cardBrand, defaultPayMethod, payMethodLabel, clientName, creditMonthlyPoints, isClubMember, isLocalDemo, payClubMonth, redeemPoints, saveClient,
  sessionClient, type Client,
} from '@/features/storefront/lib/localStore'

// El Club en la muestra sin servidor (Tweakmark): la sesión, la membresía y los puntos viven en el navegador.
// En la web real con servidor, la membresía la decide el servidor; los puntos todavía se guardan en el navegador
// (cuenta "sombra" del miembro) hasta conectarlos a la base de datos.

const SHADOW = 'srv-miembro'

/** Cuenta del miembro para puntos y juegos. Con servidor, una cuenta local "sombra" (ya validada por el servidor). */
export function memberAccount(): Client | null {
  if (typeof window === 'undefined') return null
  const c = sessionClient()
  if (c) return isClubMember(c) ? creditMonthlyPoints(c) : null
  if (isLocalDemo()) return null
  const shadow: Client = { id: SHADOW, nombre: 'Miembro', apellido: '', dni: '', telefono: '', email: '', domicilio: '', localidad: '', creado: new Date().toISOString() }
  const existing = (() => { try { return JSON.parse(window.localStorage.getItem('elvis:miembro') || 'null') as Client | null } catch { return null } })()
  const acc = existing ?? shadow
  const far = new Date(); far.setFullYear(far.getFullYear() + 1)
  acc.clubHasta = far.toISOString()
  return acc
}
/** Guarda la cuenta (la sombra va aparte, en el navegador). */
export function saveAccount(c: Client) {
  if (c.id === SHADOW) { try { window.localStorage.setItem('elvis:miembro', JSON.stringify(c)) } catch { /* nada */ } return }
  saveClient(c)
}

export function useMember() {
  const [acc, setAcc] = useState<Client | null>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const load = () => { const a = memberAccount(); setAcc(a ? { ...a } : null); setReady(true) }
    load()
    window.addEventListener('elvis:puntos', load)
    return () => window.removeEventListener('elvis:puntos', load)
  }, [])
  return { acc, ready, refresh: () => window.dispatchEvent(new Event('elvis:puntos')) }
}

/** En la página pública del Club: si ya es miembro (muestra sin servidor), lo lleva al contenido. */
export function ClubGuestGate() {
  useEffect(() => {
    if (isLocalDemo() && isClubMember(sessionClient())) window.location.replace('/rey/club/miembros')
  }, [])
  return null
}

/** En las páginas de miembros (muestra sin servidor): si no es miembro, lo lleva a la entrada. */
export function MemberGuard() {
  useEffect(() => {
    if (isLocalDemo() && !isClubMember(sessionClient())) window.location.replace('/rey/club/entrar')
  }, [])
  return null
}

/** Nombre del miembro en el saludo (en la muestra, el de la cuenta con la que ingresó). */
export function MemberName({ fallback }: { fallback: string }) {
  const [name, setName] = useState(fallback)
  useEffect(() => { const c = sessionClient(); if (isLocalDemo() && c) setName(c.nombre) }, [])
  return <>{name}</>
}

/** Saldo de puntos en la cabecera del Club. */
export function PointsBadge() {
  const { acc } = useMember()
  if (!acc) return null
  return <a href="/rey/club/puntos" className="rey-points-badge">✦ {(acc.puntos ?? 0).toLocaleString('es-AR')} puntos</a>
}

/** Entrada al Club en 3 pasos: cuenta → pago → contenido. */
export function ClubAccess() {
  const [state, setState] = useState<'cargando' | 'cuenta' | 'pago' | 'pagando'>('cargando')
  const [client, setClient] = useState<Client | null>(null)
  const [card, setCard] = useState({ numero: '', nombre: '', vence: '', cvv: '' })
  const [error, setError] = useState('')
  const [saveCard, setSaveCard] = useState(true)
  const [useSaved, setUseSaved] = useState(true)
  useEffect(() => {
    if (!isLocalDemo()) { window.location.replace('/rey/club/entrar'); return }
    const c = sessionClient()
    if (isClubMember(c)) { window.location.replace('/rey/club/miembros'); return }
    setClient(c)
    setState(c ? 'pago' : 'cuenta')
  }, [])

  const saved = defaultPayMethod(client)
  function pay(e: React.FormEvent) {
    e.preventDefault()
    if (saved && useSaved) {
      setState('pagando')
      setTimeout(() => { if (client) payClubMonth(client, payMethodLabel(saved)); window.location.href = '/rey/club/miembros' }, 1200)
      return
    }
    if (card.numero.replace(/\D/g, '').length < 15 || !card.nombre.trim() || !/^\d{2}\/\d{2}$/.test(card.vence) || card.cvv.length < 3) return setError('Completa los datos de la tarjeta (es una simulación: puedes usar 4509 9535 6623 3704, 11/30, 123).')
    setState('pagando')
    const digitsOnly = card.numero.replace(/\D/g, '')
    setTimeout(() => {
      if (client) {
        // De la tarjeta se guarda solo la marca y los últimos 4 números (si el cliente lo pidió).
        if (saveCard) addPayMethod(client, { tipo: 'tarjeta', numero: digitsOnly, titular: card.nombre, vence: card.vence })
        payClubMonth(client, `${cardBrand(digitsOnly)} •••• ${digitsOnly.slice(-4)}`)
      }
      window.location.href = '/rey/club/miembros'
    }, 1200)
  }

  if (state === 'cargando') return null
  return (
    <div className="rey-steps">
      <ol className="rey-stepper" aria-label="Pasos para entrar">
        <li className={state === 'cuenta' ? 'is-on' : 'is-done'}>1 · Tu cuenta</li>
        <li className={state !== 'cuenta' ? 'is-on' : ''}>2 · Membresía</li>
        <li>3 · Adentro</li>
      </ol>
      {state === 'cuenta' ? (
        <div className="rey-box rey-access">
          <h3>Primero, tu cuenta</h3>
          <p>Con el mismo usuario entras al Club y, si eres del equipo de Elvis, al panel.</p>
          <a className="rey-btn rey-btn-gold" href="/panel?next=/rey/club/entrar">Ingresar</a>
          <a className="rey-btn" href="/panel?crear=1&next=/rey/club/entrar">Crear mi usuario</a>
          <a className="rey-small" href="/panel?olvide=1">Olvidé mi contraseña</a>
        </div>
      ) : (
        <form className="rey-box rey-access" onSubmit={pay} noValidate>
          <h3>Hola, {client?.nombre}. Un paso y estás adentro.</h3>
          <p className="rey-big">$ {CLUB_PRICE.toLocaleString('es-AR')} <small>/ mes</small></p>
          <ul className="rey-facts">
            <li><b>Incluye</b> juegos, sorteos, rifas, subastas, ofertas, preventa, eventos y 3 preguntas por mes a Elvis</li>
            <li><b>Puntos</b> 500 de bienvenida + {POINTS_PER_MONTH.toLocaleString('es-AR')} cada mes, para canjear</li>
            <li><b>Renovación</b> mensual, la cancelas cuando quieras</li>
          </ul>
          <div className="rey-mp"><span>Mercado Pago</span> · pago con tarjeta</div>
          {saved && (
            <label className="rey-small" style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44 }}>
              <input type="checkbox" checked={useSaved} onChange={(e) => { setUseSaved(e.target.checked); setError('') }} />
              Pagar con {payMethodLabel(saved)}
            </label>
          )}
          {!(saved && useSaved) && <div className="rey-form">
            <label>Número de tarjeta<input inputMode="numeric" autoComplete="cc-number" value={card.numero} onChange={(e) => { setCard({ ...card, numero: e.target.value.replace(/[^\d ]/g, '').slice(0, 19) }); setError('') }} placeholder="0000 0000 0000 0000" /></label>
            <label>Nombre como figura en la tarjeta<input autoComplete="cc-name" value={card.nombre} onChange={(e) => { setCard({ ...card, nombre: e.target.value }); setError('') }} /></label>
            <div className="rey-form-row">
              <label>Vence<input inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" value={card.vence} onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 4); setCard({ ...card, vence: d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d }); setError('') }} /></label>
              <label>Código<input inputMode="numeric" autoComplete="cc-csc" value={card.cvv} onChange={(e) => { setCard({ ...card, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) }); setError('') }} /></label>
            </div>
            <label className="rey-small" style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44 }}>
              <input type="checkbox" checked={saveCard} onChange={(e) => setSaveCard(e.target.checked)} />
              Guardar la tarjeta para renovar automáticamente (solo marca y últimos 4 números)
            </label>
          </div>}
          {error && <p role="alert" className="rey-error">{error}</p>}
          <button type="submit" className="rey-btn rey-btn-gold" disabled={state === 'pagando'}>{state === 'pagando' ? 'Procesando pago…' : `Pagar $ ${CLUB_PRICE.toLocaleString('es-AR')}`}</button>
          <p className="rey-small rey-test">Versión de muestra: el pago es simulado, no se cobra nada. De la tarjeta solo se guarda la marca y los últimos 4 números.</p>
        </form>
      )}
    </div>
  )
}

// ---------- Puntos ----------
const PREMIOS = [
  { t: 'Chance extra en el sorteo del mes', p: 800 },
  { t: 'Lavado premium', p: 2500 },
  { t: 'Número de rifa sin cargo', p: 3000 },
  { t: 'Polarizado completo', p: 9000 },
  { t: 'Service completo', p: 15000 },
]

export function PointsSection() {
  const { acc, ready, refresh } = useMember()
  const [code, setCode] = useState<{ t: string; c: string } | null>(null)
  if (!ready) return null
  if (!acc) return <p className="rey-small">Ingresa como miembro para ver tus puntos.</p>
  const saldo = acc.puntos ?? 0
  return (
    <div className="rey-sec-grid">
      <div className="rey-box">
        <h3>Tu saldo</h3>
        <p className="rey-big">{saldo.toLocaleString('es-AR')} <small>puntos</small></p>
        <ul className="rey-facts">
          <li><b>Cada mes</b> +{POINTS_PER_MONTH.toLocaleString('es-AR')} puntos por ser miembro</li>
          <li><b>Juegos</b> puntos extra si ganas (Adivina el precio, Adivina qué auto es)</li>
        </ul>
        {code && <p className="rey-done">✦ Canjeaste «{code.t}». Tu código es <b>{code.c}</b>: muéstralo en la agencia.</p>}
      </div>
      <div className="rey-box">
        <h3>Canjear</h3>
        <ul className="rey-prizes">
          {PREMIOS.map((pr) => (
            <li key={pr.t}>
              <span>{pr.t}<small>{pr.p.toLocaleString('es-AR')} puntos</small></span>
              <button type="button" className="rey-btn" disabled={saldo < pr.p} onClick={() => { const c = redeemPoints(acc, pr.p, pr.t); if (c) { if (acc.id === SHADOW) saveAccount(acc); setCode({ t: pr.t, c }); refresh() } }}>
                {saldo < pr.p ? `Faltan ${(pr.p - saldo).toLocaleString('es-AR')}` : 'Canjear'}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="rey-box">
        <h3>Movimientos</h3>
        <ul className="rey-moves">
          {(acc.movimientos ?? []).length === 0 && <li><span>Todavía no hay movimientos.</span></li>}
          {(acc.movimientos ?? []).slice(0, 12).map((m, i) => (
            <li key={i}><span>{m.detalle}<small>{new Date(m.fecha).toLocaleDateString('es-AR')}</small></span><b className={m.puntos < 0 ? 'is-neg' : ''}>{m.puntos > 0 ? '+' : ''}{m.puntos.toLocaleString('es-AR')}</b></li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** Suma puntos por ganar un juego (una vez por ronda) y devuelve si se acreditaron. */
export function winPoints(puntos: number, detalle: string, clave: string) {
  const acc = memberAccount()
  if (!acc) return false
  const ok = awardPoints(acc, puntos, detalle, clave)
  if (acc.id === SHADOW) saveAccount(acc)
  window.dispatchEvent(new Event('elvis:puntos'))
  return ok
}

// ---------- Juego: Adivina qué auto es ----------
// DATOS DE EJEMPLO: fotos oficiales de Fiat Argentina (enlazadas). Elvis carga las rondas desde el panel.
const RONDAS = [
  { foto: 'https://600.fiat.com.ar//asset/versoes/600/blanco.png', marca: 'Fiat', modelo: '600', anio: '2026', version: 'Hybrid 1.2', zoom: '62% 55%' },
  { foto: 'https://toro.fiat.com.ar/asset/versoes/volcano-13t/Negro_Carbon.png', marca: 'Fiat', modelo: 'Toro', anio: '2026', version: 'Volcano 1.3T', zoom: '30% 50%' },
  { foto: 'https://titano.fiat.com.ar/images/Versions/endurance-mt/principal/249.png', marca: 'Fiat', modelo: 'Titano', anio: '2026', version: 'Endurance 4x4 MT', zoom: '75% 45%' },
]
const MARCAS = ['Chevrolet', 'Citroën', 'Fiat', 'Peugeot', 'Renault', 'Toyota', 'Volkswagen']
const MODELOS: Record<string, string[]> = { Fiat: ['600', 'Cronos', 'Pulse', 'Titano', 'Toro'], Peugeot: ['208', '2008', 'Partner'], Toyota: ['Hilux', 'Yaris', 'Corolla Cross'], Volkswagen: ['Amarok', 'Polo', 'T-Cross'], Renault: ['Kardian', 'Duster', 'Alaskan'], Chevrolet: ['Tracker', 'Onix', 'S10'], 'Citroën': ['C3', 'C4 Cactus', 'Basalt'] }
const VERSIONES: Record<string, string[]> = { '600': ['Hybrid 1.2', 'Hybrid La Prima', 'Abarth'], Toro: ['Freedom 1.3T', 'Volcano 1.3T', 'Ultra 2.2TD'], Titano: ['Endurance 4x4 MT', 'Freedom 4x4 MT', 'Ranch 4x4 AT'] }
const PREMIO_AUTO = 300

export function CarGuessGame() {
  const [r, setR] = useState(0)
  const [g, setG] = useState({ marca: '', modelo: '', anio: '', version: '' })
  const [res, setRes] = useState<null | { ok: boolean; aciertos: string[]; puntos: boolean }>(null)
  const ronda = RONDAS[r]
  const week = Math.floor(Date.now() / (7 * 86400000))
  function check(e: React.FormEvent) {
    e.preventDefault()
    const aciertos = (['marca', 'modelo', 'anio', 'version'] as const).filter((k) => g[k] === ronda[k])
    const ok = aciertos.length === 4
    const puntos = ok ? winPoints(PREMIO_AUTO, `Ganaste "Adivina qué auto es" (${ronda.modelo})`, `auto-${week}-${r}`) : false
    setRes({ ok, aciertos, puntos })
  }
  const sel = (k: keyof typeof g, opts: string[], label: string, disabled = false) => (
    <label>{label}
      <select value={g[k]} disabled={disabled || Boolean(res)} onChange={(e) => setG({ ...g, [k]: e.target.value, ...(k === 'marca' ? { modelo: '', version: '' } : k === 'modelo' ? { version: '' } : {}) })}>
        <option value="">Elige…</option>{opts.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  )
  const NOMBRES: Record<string, string> = { marca: 'marca', modelo: 'modelo', anio: 'año', version: 'versión' }
  return (
    <div className="rey-sec-grid">
      <div className="rey-box">
        <h3>Ronda {r + 1} de {RONDAS.length}</h3>
        <div className={`rey-guess-photo${res ? ' is-open' : ''}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ronda.foto} alt={res ? `${ronda.marca} ${ronda.modelo} ${ronda.version}` : 'Detalle del auto a adivinar'} style={{ transformOrigin: ronda.zoom }} referrerPolicy="no-referrer" />
        </div>
        <p className="rey-small">{res ? 'Este era el auto.' : 'Solo ves un detalle. ¿Qué auto es?'} Foto: Fiat Argentina.</p>
      </div>
      <form className="rey-box rey-form" onSubmit={check}>
        <h3>Tu respuesta</h3>
        {sel('marca', MARCAS, 'Marca')}
        {sel('modelo', MODELOS[g.marca] ?? [], 'Modelo', !g.marca)}
        {sel('anio', ['2023', '2024', '2025', '2026'], 'Año')}
        {sel('version', VERSIONES[g.modelo] ?? (g.modelo ? ['Base', 'Intermedia', 'Tope de gama'] : []), 'Versión exacta', !g.modelo)}
        {!res ? (
          <button type="submit" className="rey-btn rey-btn-gold" disabled={!g.marca || !g.modelo || !g.anio || !g.version}>Responder</button>
        ) : (
          <>
            <p className="rey-done">{res.ok ? `✦ ¡Exacto! ${res.puntos ? `Ganaste ${PREMIO_AUTO} puntos.` : 'Esta ronda ya te sumó puntos esta semana.'}` : `Acertaste ${res.aciertos.length} de 4${res.aciertos.length ? ` (${res.aciertos.map((a) => NOMBRES[a]).join(', ')})` : ''}. Era ${ronda.marca} ${ronda.modelo} ${ronda.anio}, ${ronda.version}.`}</p>
            {r + 1 < RONDAS.length
              ? <button type="button" className="rey-btn rey-btn-gold" onClick={() => { setR(r + 1); setG({ marca: '', modelo: '', anio: '', version: '' }); setRes(null) }}>Siguiente auto</button>
              : <p className="rey-small">Terminaste las rondas de esta semana. El lunes hay autos nuevos.</p>}
          </>
        )}
        <p className="rey-small">Acierta marca, modelo, año y versión exacta: {PREMIO_AUTO} puntos por auto.</p>
      </form>
    </div>
  )
}

export const memberLabel = (c: Client) => clientName(c)
