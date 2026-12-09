// Reemplazo de features/totem/actions.ts para la versión offline: todo vive en el navegador (localStorage).
import { toPublicTotemConfig, ticketSettingsFrom, buildTicketCode, TOTEM_REASONS, type PublicTotemConfig, type TotemBoard, type TotemReasonKey } from '@/features/totem/options'
import { loadSettings, ID_TEXT_DEFAULTS } from './settings'
import { pushVisits } from './sync'
import { renderAnnouncement, DEFAULT_SCREEN_TEMPLATE, DEFAULT_VOICE_TEMPLATE } from '@/features/totem/announce'

export type Visit = { id: string; code: string; name: string; reason: TotemReasonKey; vehicle: string; status: 'waiting' | 'attending' | 'done' | 'left'; createdAt: string; calledAt: string | null; location: string; updatedAt?: string; dni?: string; phone?: string; surname?: string }
const KEY = 'elvis-totem-offline-visits'
export function loadVisits(): Visit[] { try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] } }
/** Guarda los turnos. Marca la hora de cada cambio (para unir lo de varios equipos) y lo manda al Principal si hay conexión. */
export function saveVisits(v: Visit[]) {
  const before = new Map(loadVisits().map((x) => [x.id, JSON.stringify(x)]))
  const now = new Date().toISOString()
  const list = v.map((x) => (before.get(x.id) === JSON.stringify(x) ? x : { ...x, updatedAt: now }))
  // Si el navegador se queda sin lugar (meses de turnos), se borran primero los más viejos ya terminados.
  // Antes conviene descargarlos (Configuraciones → Seguridad → Descargar datos).
  let keep = list
  for (let i = 0; i < 40; i++) {
    try { localStorage.setItem(KEY, JSON.stringify(keep)); break } catch {
      const old = keep.filter((x) => x.status === 'done' || x.status === 'left').sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
      if (!old.length) break
      const drop = new Set(old.slice(0, Math.max(50, Math.ceil(old.length / 5))).map((x) => x.id))
      keep = keep.filter((x) => !drop.has(x.id))
    }
  }
  window.dispatchEvent(new Event('elvis-visits'))
  void pushVisits(keep, keep.length === 0)
}
/** Al cambiar el día, los que quedaron esperando o en atención de días anteriores pasan a "Se fue":
 *  así la Pantalla de turnos y "Llamar al siguiente" no muestran gente de ayer. */
export function closeOldVisits() {
  const today = new Date().toDateString()
  const list = loadVisits()
  if (!list.some((v) => (v.status === 'waiting' || v.status === 'attending') && new Date(v.createdAt).toDateString() !== today)) return
  saveVisits(list.map((v) => ((v.status === 'waiting' || v.status === 'attending') && new Date(v.createdAt).toDateString() !== today ? { ...v, status: 'left' as const } : v)))
}
const label = (k: string) => loadSettings().layout.buttons.find((b) => b.key === k)?.label ?? TOTEM_REASONS.find((r) => r.key === k)?.label ?? ''

export async function getTotemConfig(): Promise<PublicTotemConfig> { return offlineConfig() }
export function offlineConfig(): PublicTotemConfig {
  const st = loadSettings(); const sc = st.screens
  const picked = sc.identify ? [...(sc.dni ? ['dni'] : []), ...(sc.phone ? ['phone'] : []), ...(sc.anonymous !== false ? ['anonymous'] : [])] : ['anonymous']
  // Si se apagan las tres formas, la persona entra igual sin datos (el tótem nunca queda trabado).
  const ids = picked.length ? picked : ['anonymous']
  return { ...toPublicTotemConfig(null), welcomeTitle: st.welcomeTitle, welcomeSubtitle: st.welcomeSubtitle, thankYouMessage: st.thankYouMessage, idleSeconds: Math.min(300, Math.max(15, st.idleSeconds || 45)), askName: sc.name, askVehicle: sc.vehicle, askSurname: sc.name && !!sc.surname, thenPhone: !sc.dniThenPhone ? 'off' : sc.dniThenPhoneSkip === false ? 'required' : 'optional', thenDni: !sc.phoneThenDni ? 'off' : sc.phoneThenDniSkip === false ? 'required' : 'optional', idOptions: ids as any, fullRegistration: st.registration === 'full',
    idTexts: Object.fromEntries(Object.entries(ID_TEXT_DEFAULTS).map(([k, d]) => [k, { label: st.idTexts?.[k]?.label?.trim() || d.label, hint: st.idTexts?.[k]?.hint ?? d.hint }])),
    anonymousAsksName: true, nameSkip: sc.nameSkip !== false, surnameSkip: sc.surnameSkip !== false }
}

export async function getTotemBoard(): Promise<TotemBoard | null> { return buildBoard() }
export function buildBoard(): TotemBoard {
  const visits = loadVisits()
  const st0 = loadSettings()
  const bn = st0.boardName ?? { show: false, surname: 'initial' }
  const entry = (v: Visit) => {
    const short = v.name ? v.name.split(' ')[0] : ''
    // Nombre en pantalla: el nombre (sin el apellido) y el apellido según la configuración.
    const sur = v.surname ?? ''
    const first = sur && v.name.endsWith(' ' + sur) ? v.name.slice(0, -sur.length - 1) : v.name
    const shown = !bn.show || !first ? '' : bn.surname === 'full' && sur ? `${first} ${sur}` : bn.surname === 'initial' && sur ? `${first} ${sur[0].toUpperCase()}.` : first
    return {
      id: v.id, code: v.code, location: v.location, directions: '', label: shown, reasonLabel: label(v.reason), advisor: '',
      screenText: renderAnnouncement(DEFAULT_SCREEN_TEMPLATE, { lugar: v.location }) || 'Acercate, por favor',
      announcement: renderAnnouncement(DEFAULT_VOICE_TEMPLATE, { codigo: v.code, nombre: short, lugar: v.location }),
      audioUrl: '', calledAt: v.calledAt, status: v.status, callSound: (v.location && st0.placeSounds?.[v.location]) || undefined,
    }
  }
  const called = visits.filter((v) => v.calledAt && v.status === 'attending').sort((a, b) => (b.calledAt! > a.calledAt! ? 1 : -1))
  const waiting = visits.filter((v) => v.status === 'waiting')
  const st = loadSettings()
  return { active: true, title: 'Turnos', sound: st.sound, callSound: st.callSound, callSoundUrl: '', callVolume: st.volume * (st.boost || 1), callRepeat: st.repeat, voiceMode: 'browser', now: new Date().toISOString(), called: called.slice(0, 6).map(entry), waiting: waiting.map(entry), waitingCount: waiting.length }
}

export type TotemVisitInput = { identification: string; dni?: string; phone?: string; name?: string; lastName?: string; reason: string; vehicleDetail?: string; rooftopSlug?: string; idempotencyKey: string }
export type TotemVisitResult = { success: true; ticketCode: string; greetingName: string } | { success: false; error: string }

export async function submitTotemVisitAction(input: TotemVisitInput): Promise<TotemVisitResult> {
  await new Promise((r) => setTimeout(r, 500))
  const visits = loadVisits()
  const reason = input.reason as TotemReasonKey
  const known = TOTEM_REASONS.some((r) => r.key === reason) ? reason : ('other' as TotemReasonKey)
  const settings = ticketSettingsFrom(null)
  // Los números arrancan de nuevo cada día (A001 a la mañana, no A1234 al mes) y no pasan de 3 cifras.
  const today = new Date().toDateString()
  const order = (visits.filter((v) => v.reason === reason && new Date(v.createdAt).toDateString() === today).length % 999) + 1
  const code = buildTicketCode(settings, known, order)
  const name = (input.name || '').trim()
  visits.push({ id: input.idempotencyKey + Date.now(), code, name, reason, vehicle: input.vehicleDetail || '', status: 'waiting', createdAt: new Date().toISOString(), calledAt: null, location: '', ...(input.dni ? { dni: input.dni } : {}), ...(input.phone ? { phone: input.phone } : {}), ...(input.lastName ? { surname: input.lastName.trim() } : {}) })
  saveVisits(visits)
  return { success: true, ticketCode: code, greetingName: name.split(' ')[0] || '' }
}
