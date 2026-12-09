'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeftRight, BadgeDollarSign, CalendarCheck, Car, CarFront, Check, ChevronLeft, Delete, FileText,
  IdCard, KeyRound, Landmark, MessageCircle, Repeat, Smartphone, Sparkles, UserRound, X,
  Pointer, Wrench, ShieldCheck, Users, Briefcase, Handshake, Star,
  type LucideIcon,
} from 'lucide-react'

import { ElvisLogo } from '@/features/storefront/components/ElvisLogo'
import { getTotemConfig, submitTotemVisitAction } from './actions'
import {
  cleanCellphone, cleanDni, TOTEM_ID_OPTIONS, TOTEM_REASONS,
  type PublicTotemConfig, type TotemIdKey, type TotemReasonKey,
} from './options'

type Step = 'welcome' | 'identify' | 'keypad' | 'name' | 'surname' | 'topic' | 'reason' | 'vehicle' | 'sending' | 'done'

const REASON_ICONS: Record<TotemReasonKey, LucideIcon> = {
  'buy-new': Sparkles,
  'buy-used': CarFront,
  'sell-used': BadgeDollarSign,
  'plan-canje': Repeat,
  'trade-new': ArrowLeftRight,
  financing: Landmark,
  pickup: KeyRound,
  appointment: CalendarCheck,
  paperwork: FileText,
  other: MessageCircle,
}
/**
 * Los motivos se agrupan en pocos temas: primero se elige el tema (un toque) y, solo si ese tema tiene más de un
 * motivo activo, la opción puntual (segundo toque). Con 4 motivos activos o menos se muestran directo.
 */
const TOPICS: { key: string; label: string; hint: string; icon: LucideIcon; reasons: TotemReasonKey[] }[] = [
  { key: 'buy', label: 'Comprar un auto', hint: '0 km o usado', icon: CarFront, reasons: ['buy-new', 'buy-used'] },
  { key: 'mine', label: 'Mi auto', hint: 'Venderlo o entregarlo como parte de pago', icon: Repeat, reasons: ['sell-used', 'plan-canje', 'trade-new'] },
  { key: 'money', label: 'Financiación y papeles', hint: 'Créditos, cuotas, transferencias', icon: Landmark, reasons: ['financing', 'paperwork'] },
  { key: 'have', label: 'Ya tengo turno o compra', hint: 'Retirar mi unidad o una cita', icon: CalendarCheck, reasons: ['pickup', 'appointment'] },
  { key: 'other', label: 'Otro motivo', hint: 'Consulta general', icon: MessageCircle, reasons: ['other'] },
]

/** Íconos que se pueden elegir para un botón o un grupo armado a mano. */
export const TOTEM_ICONS: Record<string, LucideIcon> = {
  auto: CarFront, nuevo: Sparkles, dinero: BadgeDollarSign, canje: Repeat, cambio: ArrowLeftRight, banco: Landmark,
  llave: KeyRound, agenda: CalendarCheck, papeles: FileText, consulta: MessageCircle, taller: Wrench, seguro: ShieldCheck,
  personas: Users, asesor: Briefcase, acuerdo: Handshake, destacado: Star,
}

/**
 * Pantallas armadas a mano (versión offline / configuración): botones propios y grupos propios.
 * Si hay grupos, primero se elige el grupo y después el botón; sin grupos, los botones van directo.
 */
export type TotemLayout = {
  buttons: { key: string; label: string; hint: string; icon: string; asksVehicle: boolean }[]
  groups: { key: string; label: string; hint: string; icon: string; buttons: string[] }[]
}
type ShownReason = { key: string; label: string; hint: string; asksVehicle: boolean; Icon: LucideIcon }

const ID_ICONS: Record<TotemIdKey, LucideIcon> = { dni: IdCard, phone: Smartphone, anonymous: UserRound }

const DONE_SECONDS = 10
const CONFIG_REFRESH_MS = 60_000

function newKey() {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  return `totem-${random}`
}

function formatDni(digits: string) {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

function formatPhone(digits: string) {
  // 11 2345 6789 (AMBA) — para el resto se muestra en bloques igual de legibles.
  if (digits.length <= 2) return digits
  if (digits.length <= 6) return `${digits.slice(0, 2)} ${digits.slice(2)}`
  return `${digits.slice(0, 2)} ${digits.slice(2, 6)} ${digits.slice(6)}`
}

// Escala todo el tótem según el tamaño de la pantalla (diseñado para 1280×760, o 760×1280 en vertical): en un TV grande
// crece y ocupa el espacio; en una pantalla chica se achica para que nada quede enorme ni se corte.
function useFitScale() {
  const [z, setZ] = useState(1)
  useEffect(() => {
    const calc = () => setZ(Math.min(2.4, Math.max(0.55, (window.innerHeight > window.innerWidth ? Math.min(window.innerWidth / 760, window.innerHeight / 1280) : Math.min(window.innerWidth / 1280, window.innerHeight / 760)))))
    calc()
    window.addEventListener('resize', calc)
    return () => window.removeEventListener('resize', calc)
  }, [])
  return z
}

export function TotemScreen({ initialConfig, rooftopSlug, layout }: { initialConfig: PublicTotemConfig; rooftopSlug: string; layout?: TotemLayout }) {
  const zoom = useFitScale()
  const fitStyle = zoom === 1 ? undefined : ({ '--fit': zoom } as React.CSSProperties)
  const [config, setConfig] = useState(initialConfig)
  const [step, setStep] = useState<Step>('welcome')
  const [history, setHistory] = useState<Step[]>([])
  const [idMode, setIdMode] = useState<TotemIdKey>('anonymous')
  const [digits, setDigits] = useState('')
  const [name, setName] = useState('')
  const [surname, setSurname] = useState('')
  const [reason, setReason] = useState<string | null>(null)
  const [topic, setTopic] = useState<string | null>(null)
  const [vehicle, setVehicle] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ ticketCode: string; greetingName: string; reasonLabel: string } | null>(null)
  const [doneLeft, setDoneLeft] = useState(DONE_SECONDS)
  // Segundo número que se pide después del primero (DNI → celular o celular → DNI).
  const [second, setSecond] = useState(false)
  const dniRef = useRef('')
  const phoneRef = useRef('')
  const primaryRef = useRef<TotemIdKey>('anonymous')
  const idempotencyKey = useRef(newKey())
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const reset = useCallback(() => {
    setStep('welcome')
    setHistory([])
    setIdMode('anonymous')
    setDigits('')
    setSecond(false)
    dniRef.current = ''
    phoneRef.current = ''
    primaryRef.current = 'anonymous'
    setName('')
    setSurname('')
    setReason(null)
    setTopic(null)
    setVehicle('')
    setError('')
    setResult(null)
    idempotencyKey.current = newKey()
  }, [])

  // Vuelve solo al inicio si nadie toca la pantalla (no en el saludo ni en el agradecimiento).
  const armIdle = useCallback(() => {
    if (idleTimer.current) clearTimeout(idleTimer.current)
    if (step === 'welcome' || step === 'done' || step === 'sending') return
    idleTimer.current = setTimeout(reset, config.idleSeconds * 1000)
  }, [step, config.idleSeconds, reset])

  useEffect(() => {
    armIdle()
    return () => { if (idleTimer.current) clearTimeout(idleTimer.current) }
  }, [armIdle])

  // La configuración se puede cambiar desde el panel: se vuelve a leer mientras la pantalla espera.
  useEffect(() => {
    if (step !== 'welcome') return
    const timer = setInterval(() => { getTotemConfig().then(setConfig).catch(() => {}) }, CONFIG_REFRESH_MS)
    return () => clearInterval(timer)
  }, [step])

  // Cuenta regresiva del agradecimiento; al llegar a cero vuelve al saludo.
  useEffect(() => {
    if (step !== 'done') return
    const timer = setTimeout(() => (doneLeft <= 1 ? reset() : setDoneLeft(doneLeft - 1)), 1000)
    return () => clearTimeout(timer)
  }, [step, doneLeft, reset])

  const reasons: ShownReason[] = layout
    ? layout.buttons.map((b) => ({ ...b, Icon: TOTEM_ICONS[b.icon] ?? MessageCircle }))
    : TOTEM_REASONS.filter((r) => config.reasons.includes(r.key)).map((r) => ({ ...r, Icon: REASON_ICONS[r.key] }))
  const idOptions = TOTEM_ID_OPTIONS.filter((o) => config.idOptions.includes(o.key)).map((o) => ({ ...o, label: config.idTexts?.[o.key]?.label?.trim() || o.label, hint: config.idTexts?.[o.key]?.hint?.trim() ?? o.hint }))
  const ready = config.active && reasons.length > 0 && idOptions.length > 0
  const topics = (layout
    ? layout.groups.map((g) => ({ key: g.key, label: g.label, hint: g.hint, icon: TOTEM_ICONS[g.icon] ?? MessageCircle, reasons: g.buttons }))
    : TOPICS.map((t) => ({ ...t, reasons: t.reasons as string[] }))
  ).map((t) => ({ ...t, active: reasons.filter((r) => t.reasons.includes(r.key)) })).filter((t) => t.active.length > 0)
  // Sistema real: todos los motivos juntos (versión clásica). Agrupar solo si se arman grupos (layout).
  const grouped = layout ? topics.length > 0 : false
  /** Paso del motivo: por temas si hay muchos motivos, o la lista directa si son pocos. */
  const reasonStep: Step = grouped ? 'topic' : 'reason'
  const shownReasons = grouped && topic ? (topics.find((t) => t.key === topic)?.active ?? reasons) : reasons

  function chooseTopic(key: string) {
    const t = topics.find((x) => x.key === key)
    if (!t) return
    setTopic(key)
    if (t.active.length === 1) chooseReason(t.active[0].key)
    else go('reason')
  }

  function go(next: Step) {
    setError('')
    setHistory((h) => [...h, step])
    setStep(next)
  }

  function back() {
    setError('')
    const prev = history[history.length - 1]
    if (!prev || prev === 'welcome') { reset(); return }
    // Desde el segundo número se vuelve al primero, con lo que ya había escrito.
    if (step === 'keypad' && second) {
      const first = idMode === 'dni' ? 'phone' : 'dni'
      if (idMode === 'dni') dniRef.current = ''; else phoneRef.current = ''
      setIdMode(first); setDigits(first === 'dni' ? dniRef.current : phoneRef.current); setSecond(false)
    }
    setHistory(history.slice(0, -1))
    setStep(prev)
  }

  const full = !!config.fullRegistration
  const nameSkip = !full && config.nameSkip !== false
  const surnameSkip = !full && config.surnameSkip !== false
  const askSurname = full || !!config.askSurname
  /** Si después de este número se pide el otro, y si se puede saltear. El registro completo pide siempre DNI y celular. */
  const follow = (m: TotemIdKey) => (full ? (m === 'dni' ? 'required' : 'off') : m === 'dni' ? config.thenPhone ?? 'off' : m === 'phone' ? config.thenDni ?? 'off' : 'off')
  const afterNumbers: Step = full || config.askName ? 'name' : reasonStep

  function afterIdentify(mode: TotemIdKey) {
    setIdMode(mode)
    primaryRef.current = mode
    dniRef.current = ''; phoneRef.current = ''; setSecond(false)
    setDigits('')
    if (mode === 'anonymous') go(config.askName || config.anonymousAsksName ? 'name' : reasonStep)
    else go('keypad')
  }

  function start() {
    if (!ready) return
    dniRef.current = ''; phoneRef.current = ''; setSecond(false)
    if (full) { setIdMode('dni'); primaryRef.current = 'dni'; setDigits(''); setHistory(['welcome']); setStep('keypad'); return }
    if (idOptions.length === 1) {
      const only = idOptions[0].key
      setIdMode(only)
      primaryRef.current = only
      setHistory(['welcome'])
      setStep(only === 'anonymous' ? (config.askName || config.anonymousAsksName ? 'name' : reasonStep) : 'keypad')
      return
    }
    go('identify')
  }

  function confirmDigits() {
    const ok = idMode === 'dni' ? cleanDni(digits) : cleanCellphone(digits)
    if (!ok) {
      setError(idMode === 'dni' ? 'El DNI tiene 7 u 8 números.' : 'Ingresá código de área y número, sin 0 ni 15 (10 números).')
      return
    }
    if (idMode === 'dni') dniRef.current = digits; else phoneRef.current = digits
    // Después del DNI puede pedir el celular (o al revés); el registro completo lo pide siempre.
    if (!second && follow(idMode) !== 'off') {
      const other: TotemIdKey = idMode === 'dni' ? 'phone' : 'dni'
      setSecond(true); setIdMode(other); setDigits(other === 'dni' ? dniRef.current : phoneRef.current); go('keypad'); return
    }
    go(afterNumbers)
  }
  /** "Prefiero no decirlo" en el segundo número: sigue sin guardarlo. */
  function skipSecond() {
    if (idMode === 'dni') dniRef.current = ''; else phoneRef.current = ''
    setDigits('')
    go(afterNumbers)
  }

  function chooseReason(key: string) {
    setReason(key)
    const r = reasons.find((x) => x.key === key)
    if (full || (config.askVehicle && r?.asksVehicle)) go('vehicle')
    else void send(key, '')
  }

  async function send(reasonKey: string, vehicleDetail: string) {
    setHistory((h) => [...h, step])
    setStep('sending')
    setError('')
    const response = await submitTotemVisitAction({
      identification: full ? 'dni' : primaryRef.current,
      dni: dniRef.current || undefined,
      phone: phoneRef.current || undefined,
      name: [name.trim(), surname.trim()].filter(Boolean).join(' ') || undefined,
      lastName: surname.trim() || undefined,
      reason: reasonKey,
      vehicleDetail: vehicleDetail.trim() || undefined,
      rooftopSlug: rooftopSlug || undefined,
      idempotencyKey: idempotencyKey.current,
    })
    if (response.success) {
      setResult({ ticketCode: response.ticketCode, greetingName: response.greetingName, reasonLabel: reasons.find((x) => x.key === reasonKey)?.label ?? '' })
      setDoneLeft(DONE_SECONDS)
      setStep('done')
    } else {
      setError(response.error)
      setStep(full || (config.askVehicle && reasons.find((x) => x.key === reasonKey)?.asksVehicle) ? 'vehicle' : reasonStep)
      setHistory((h) => h.slice(0, -1))
    }
  }

  return (
    <div className="totem-screen" onPointerDown={armIdle} style={fitStyle}>
      {step !== 'welcome' && step !== 'done' && step !== 'sending' && (
        <header className="totem-bar">
          <button type="button" className="totem-nav" onClick={back}><ChevronLeft aria-hidden /> Volver</button>
          <ElvisLogo className="totem-bar-logo" />
          <button type="button" className="totem-nav" onClick={reset}><X aria-hidden /> Cancelar</button>
        </header>
      )}

      {step === 'welcome' && (
        <button type="button" className="totem-welcome" onClick={start} disabled={!ready}>
          <ElvisLogo className="totem-logo" />
          <h1>{config.welcomeTitle}</h1>
          {ready ? (
            <>
              {config.welcomeSubtitle && <p className="totem-sub">{config.welcomeSubtitle}</p>}
              <span className="totem-tap-wrap">
                <span className="totem-tap">Tocá para comenzar</span>
                {/* Una mano que va y toca el botón, para que se entienda qué hacer. */}
                <span className="totem-hand" aria-hidden><Pointer /></span>
              </span>
            </>
          ) : (
            <p className="totem-sub">Acercate a recepción y te atendemos enseguida.</p>
          )}
        </button>
      )}

      {step === 'identify' && (
        <section className="totem-step">
          <h2>¿Cómo querés registrarte?</h2>
          <p className="totem-help">Elegí una opción. Tus datos solo los usa el equipo de Elvis para atenderte.</p>
          <div className={`totem-grid totem-grid-${idOptions.length}`}>
            {idOptions.map((o) => {
              const Icon = ID_ICONS[o.key]
              return (
                <button key={o.key} type="button" className="totem-card" onClick={() => afterIdentify(o.key)}>
                  <Icon className="totem-card-icon" aria-hidden />
                  <strong>{o.label}</strong>
                  <span>{o.hint}</span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {step === 'keypad' && (
        <section className="totem-step">
          <h2>{idMode === 'dni' ? 'Ingresá tu DNI' : 'Ingresá tu celular'}</h2>
          <p className="totem-help">{idMode === 'dni' ? 'Solo números, sin puntos.' : 'Con código de área, sin 0 ni 15. Ej.: 11 2345 6789'}</p>
          <output className={`totem-display${digits ? '' : ' is-empty'}`} aria-live="polite">
            {digits ? (idMode === 'dni' ? formatDni(digits) : formatPhone(digits)) : idMode === 'dni' ? '__.___.___' : '__ ____ ____'}
          </output>
          {error && <p className="totem-error" role="alert">{error}</p>}
          <Keypad
            onDigit={(d) => { setError(''); setDigits((v) => (v.length < (idMode === 'dni' ? 8 : 10) ? v + d : v)) }}
            onDelete={() => setDigits((v) => v.slice(0, -1))}
            onOk={confirmDigits}
            okDisabled={idMode === 'dni' ? digits.length < 7 : digits.length < 10}
          />
          {second && follow(idMode === 'dni' ? 'phone' : 'dni') === 'optional' && (
            <div className="totem-actions">
              <button type="button" className="totem-btn totem-btn-ghost" onClick={skipSecond}>Prefiero no decirlo</button>
            </div>
          )}
        </section>
      )}

      {step === 'name' && (
        <section className="totem-step">
          <h2>¿Cómo te llamás?</h2>
          <p className="totem-help">{nameSkip ? 'Opcional. Así te llamamos por tu nombre.' : 'Tu nombre. Así te llamamos.'}</p>
          <output className={`totem-display totem-display-text${name ? '' : ' is-empty'}`}>{name || 'Tu nombre'}</output>
          <TextKeyboard value={name} onChange={(v) => setName(v.slice(0, 40))} onEnter={() => { if (name.trim()) go(askSurname ? 'surname' : reasonStep) }} />
          <div className="totem-actions">
            {nameSkip && <button type="button" className="totem-btn totem-btn-ghost" onClick={() => { setName(''); go(reasonStep) }}>Prefiero no decirlo</button>}
            <button type="button" className="totem-btn" onClick={() => go(askSurname ? 'surname' : reasonStep)} disabled={!name.trim()}>Continuar <Check aria-hidden /></button>
          </div>
        </section>
      )}

      {step === 'surname' && (
        <section className="totem-step">
          <h2>{name.trim() ? `${name.trim().split(' ')[0]}, ¿cuál es tu apellido?` : '¿Cuál es tu apellido?'}</h2>
          <p className="totem-help">{surnameSkip ? 'Opcional.' : 'Así te registramos.'}</p>
          <output className={`totem-display totem-display-text${surname ? '' : ' is-empty'}`}>{surname || 'Tu apellido'}</output>
          <TextKeyboard value={surname} onChange={(v) => setSurname(v.slice(0, 40))} onEnter={() => { if (surname.trim()) go(reasonStep) }} />
          <div className="totem-actions">
            {surnameSkip && <button type="button" className="totem-btn totem-btn-ghost" onClick={() => { setSurname(''); go(reasonStep) }}>Prefiero no decirlo</button>}
            <button type="button" className="totem-btn" onClick={() => go(reasonStep)} disabled={!surname.trim()}>Continuar <Check aria-hidden /></button>
          </div>
        </section>
      )}

      {step === 'topic' && (
        <section className="totem-step">
          <h2>{name.trim() ? `${name.trim().split(' ')[0]}, ¿a qué venís hoy?` : '¿A qué venís hoy?'}</h2>
          {error && <p className="totem-error" role="alert">{error}</p>}
          <div className="totem-grid totem-grid-topics">
            {topics.map((t) => (
              <button key={t.key} type="button" className={`totem-card${topic === t.key ? ' is-selected' : ''}`} onClick={() => chooseTopic(t.key)}>
                <t.icon className="totem-card-icon" aria-hidden />
                <strong>{t.label}</strong>
                <span>{t.hint}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 'reason' && (
        <section className="totem-step">
          <h2>{grouped && topic ? topics.find((t) => t.key === topic)?.label : name.trim() ? `${name.trim().split(' ')[0]}, ¿en qué te ayudamos?` : '¿En qué te podemos ayudar?'}</h2>
          {grouped && topic && <p className="totem-help">Elegí la opción que más se parece.</p>}
          {error && <p className="totem-error" role="alert">{error}</p>}
          <div className={`totem-grid ${grouped && topic ? `totem-grid-${Math.min(shownReasons.length, 3)}` : 'totem-grid-reasons'}`}>
            {shownReasons.map((r) => {
              const Icon = r.Icon
              return (
                <button key={r.key} type="button" className={`totem-card${reason === r.key ? ' is-selected' : ''}`} onClick={() => chooseReason(r.key)}>
                  <Icon className="totem-card-icon" aria-hidden />
                  <strong>{r.label}</strong>
                  <span>{r.hint}</span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {step === 'vehicle' && reason && (
        <section className="totem-step">
          <h2>{full ? '¿Con qué auto venís?' : '¿Qué auto traés?'}</h2>
          <p className="totem-help">{full ? 'Marca, modelo y año. Ej.: Fiat Cronos 2021. Si no viniste en auto, tocá "No traigo auto".' : 'Opcional. Marca, modelo y año. Ej.: Fiat Cronos 2021'}</p>
          <output className={`totem-display totem-display-text${vehicle ? '' : ' is-empty'}`}><Car aria-hidden className="totem-inline-icon" />{vehicle || 'Marca, modelo y año'}</output>
          {error && <p className="totem-error" role="alert">{error}</p>}
          <TextKeyboard value={vehicle} onChange={(v) => setVehicle(v.slice(0, 60))} onEnter={() => { if (vehicle.trim() && reason) void send(reason, vehicle) }} withNumbers />
          <div className="totem-actions">
            <button type="button" className="totem-btn totem-btn-ghost" onClick={() => { setVehicle(''); void send(reason, '') }}>{full ? 'No traigo auto' : 'Saltar'}</button>
            <button type="button" className="totem-btn" onClick={() => void send(reason, vehicle)} disabled={!vehicle.trim()}>Listo <Check aria-hidden /></button>
          </div>
        </section>
      )}

      {step === 'sending' && (
        <section className="totem-center">
          <span className="totem-spinner" aria-hidden />
          <p className="totem-sub">Registrando tu llegada…</p>
        </section>
      )}

      {step === 'done' && result && (
        <button type="button" className="totem-center totem-done" onClick={reset}>
          <span className="totem-check"><Check aria-hidden /></span>
          <h1>{result.greetingName ? `¡Gracias, ${result.greetingName}!` : '¡Gracias!'}</h1>
          {config.showTurnNumber && result.ticketCode && (
            <p className="totem-turn">
              <span>{config.ticketType === 'number' ? 'Tu número' : 'Tu código'}</span>
              <strong>{result.ticketCode}</strong>
              <small>Te llamamos por este {config.ticketType === 'number' ? 'número' : 'código'}</small>
            </p>
          )}
          {result.reasonLabel && <p className="totem-reason">Motivo de tu visita: <b>{result.reasonLabel}</b></p>}
          <p className="totem-sub">{config.thankYouMessage}</p>
          <span className="totem-small">Esta pantalla vuelve al inicio en {doneLeft} s</span>
        </button>
      )}
    </div>
  )
}

/** Teclas de un teclado físico (o de un lector/control) también escriben, además de los botones de la pantalla. */
function usePhysicalKeys(handle: (e: KeyboardEvent) => boolean) {
  const ref = useRef(handle)
  ref.current = handle
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      const t = e.target as HTMLElement | null
      if (t?.matches?.('input,textarea,select,[contenteditable=true]')) return
      if (ref.current(e)) e.preventDefault()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
}

function Keypad({ onDigit, onDelete, onOk, okDisabled }: { onDigit: (d: string) => void; onDelete: () => void; onOk: () => void; okDisabled: boolean }) {
  usePhysicalKeys((e) => {
    if (/^[0-9]$/.test(e.key)) { onDigit(e.key); return true }
    if (e.key === 'Backspace' || e.key === 'Delete') { onDelete(); return true }
    if (e.key === 'Enter') { if (!okDisabled) onOk(); return true }
    return false
  })
  return (
    <div className="totem-keypad">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
        <button key={d} type="button" className="totem-key" onClick={() => onDigit(d)}>{d}</button>
      ))}
      <button type="button" className="totem-key totem-key-muted" onClick={onDelete} aria-label="Borrar"><Delete aria-hidden /></button>
      <button type="button" className="totem-key" onClick={() => onDigit('0')}>0</button>
      <button type="button" className="totem-key totem-key-ok" onClick={onOk} disabled={okDisabled} aria-label="Continuar"><Check aria-hidden /></button>
    </div>
  )
}

const LETTER_ROWS = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM']

function TextKeyboard({ value, onChange, onEnter, withNumbers = false }: { value: string; onChange: (v: string) => void; onEnter?: () => void; withNumbers?: boolean }) {
  const add = (ch: string) => {
    const atWordStart = value === '' || value.endsWith(' ')
    onChange(value + (atWordStart || withNumbers ? ch.toUpperCase() : ch.toLowerCase()))
  }
  const space = () => onChange(value && !value.endsWith(' ') ? value + ' ' : value)
  // Teclado físico: letras (con tildes y ñ), números, espacio, guion/punto/apóstrofo, borrar y Enter para continuar.
  usePhysicalKeys((e) => {
    if (e.key === 'Enter') { onEnter?.(); return true }
    if (e.key === 'Backspace') { onChange(value.slice(0, -1)); return true }
    if (e.key === ' ') { space(); return true }
    if (e.key.length === 1 && (withNumbers ? /[\p{L}0-9.'\-]/u : /[\p{L}.'\-]/u).test(e.key)) { add(e.key); return true }
    return false
  })
  const rows = withNumbers ? ['1234567890', ...LETTER_ROWS] : LETTER_ROWS
  return (
    <div className="totem-keyboard">
      {rows.map((row) => (
        <div key={row} className="totem-kb-row">
          {row.split('').map((ch) => (
            <button key={ch} type="button" className="totem-kb-key" onClick={() => add(ch)}>{ch}</button>
          ))}
        </div>
      ))}
      <div className="totem-kb-row">
        <button type="button" className="totem-kb-key totem-kb-space" onClick={space}>Espacio</button>
        <button type="button" className="totem-kb-key totem-kb-del" onClick={() => onChange(value.slice(0, -1))} aria-label="Borrar"><Delete aria-hidden /></button>
      </div>
    </div>
  )
}
