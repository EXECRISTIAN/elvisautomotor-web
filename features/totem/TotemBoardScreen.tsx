'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { MapPin, Volume2, VolumeOff, VolumeX } from 'lucide-react'

import { ElvisLogo } from '@/features/storefront/components/ElvisLogo'
import { getTotemBoard } from './actions'
import type { TotemBoard, TotemBoardEntry } from './options'
import { playAudioUrl, playCallSound } from './sounds'

// Pantalla de turnos para la TV de la sala de espera (/totem/pantalla). Se actualiza sola cada pocos
// segundos. Cuando el personal toca "Llamar" (o "Volver a llamar") en Panel → Tótem, el código aparece
// grande, suena un aviso y, si se activó el sonido, se anuncia en voz alta.

const REFRESH_MS = 4000
/** Cuánto se destaca un llamado nuevo en grande. */
const SPOTLIGHT_MS = 90_000
const MAX_WAITING_SHOWN = 10

function clock(date: Date) {
  return date.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' })
}

/** Hace cuánto se llamó: "recién", "hace 3 min", "hace 1 h 10 min". */
function ago(calledAt: string, nowMs: number) {
  const min = Math.max(0, Math.floor((nowMs - new Date(calledAt).getTime()) / 60_000))
  if (min < 1) return 'recién'
  if (min < 60) return `hace ${min} min`
  const h = Math.floor(min / 60), m = min % 60
  return `hace ${h} h${m ? ` ${m} min` : ''}`
}

/** La frase del llamado con el lugar bien marcado (si la frase no lo nombra, va al final). */
function WhereText({ text, place }: { text: string; place: string }) {
  if (!place) return <>{text}</>
  const badge = <b className="tvb-place"><MapPin aria-hidden />{place}</b>
  const i = text.indexOf(place)
  if (i < 0) return <>{text} {badge}</>
  // Sin el punto final pegado a la etiqueta del lugar (quedaba suelto: "Acercate a [Box 1] .").
  return <>{text.slice(0, i)}{badge}{text.slice(i + place.length).replace(/^\.\s*$/, '')}</>
}

/**
 * Un solo motor de audio para toda la página. Los navegadores lo dejan "en pausa" hasta el primer toque o tecla
 * en cualquier parte (por ejemplo, al abrir el menú para entrar a la Pantalla de turnos); ahí se activa solo, sin
 * botón. En la app de Android y en navegadores de tótem configurados para reproducir sin toque, suena desde el inicio.
 */
let sharedAudio: AudioContext | null = null
function getAudio() {
  if (typeof window === 'undefined') return null
  try {
    if (!sharedAudio) {
      sharedAudio = new AudioContext()
      const unlock = () => { void sharedAudio?.resume() }
      for (const ev of ['pointerdown', 'keydown', 'touchstart', 'click']) window.addEventListener(ev, unlock, { capture: true, passive: true })
    }
    if (sharedAudio.state === 'suspended') void sharedAudio.resume().catch(() => {})
  } catch { /* sin audio: la pantalla funciona igual */ }
  return sharedAudio
}
if (typeof window !== 'undefined') getAudio()

function callKey(entry: TotemBoardEntry) {
  return `${entry.id}:${entry.calledAt}`
}

/** Pausa entre una repetición del llamado y la siguiente, contada desde que terminó el audio. */
const REPEAT_PAUSE_MS = 2000

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

/** Voz del navegador (gratis). Espera a que termine de hablar. */
function speak(text: string, volume: number) {
  return new Promise<void>((resolve) => {
    if (!('speechSynthesis' in window) || !text) return resolve()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'es-AR'
    utterance.rate = 0.92
    utterance.volume = Math.min(1, volume)
    const done = () => resolve()
    utterance.onend = done
    utterance.onerror = done
    window.setTimeout(done, 15_000)
    window.speechSynthesis.speak(utterance)
  })
}

/** status: íconos extra a la izquierda del reloj (ej. la conexión Wi-Fi en la app sin internet). */
export function TotemBoardScreen({ initialBoard, status }: { initialBoard: TotemBoard; status?: ReactNode }) {
  const [board, setBoard] = useState(initialBoard)
  const [offline, setOffline] = useState(false)
  const [now, setNow] = useState<Date | null>(null)
  const [flashKey, setFlashKey] = useState<string | null>(null)
  const audio = useRef<AudioContext | null>(getAudio())
  // El navegador bloqueó el audio (nadie tocó la pantalla todavía): se muestra un ícono para habilitarlo.
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    const a = audio.current; if (!a) return
    const r = () => setBlocked(a.state !== 'running')
    const t = window.setTimeout(r, 800)
    a.addEventListener('statechange', r)
    return () => { window.clearTimeout(t); a.removeEventListener('statechange', r) }
  }, [])
  // Llamados ya anunciados: los que estaban al abrir la pantalla no se vuelven a anunciar.
  const announced = useRef(new Set(initialBoard.called.map(callKey)))
  // Los anuncios van de a uno: si llaman a dos seguidos, el segundo espera al primero.
  const queue = useRef<Promise<void>>(Promise.resolve())

  const playSound = useCallback(async (b: TotemBoard, entry?: TotemBoardEntry) => {
    const volume = b.callVolume / 100
    // Cada lugar puede tener su propio sonido (ej. Box 1 suena distinto a Gestoría).
    const key = entry?.callSound || b.callSound
    if (key === 'custom' && b.callSoundUrl) return playAudioUrl(b.callSoundUrl, volume)
    if (!audio.current || key === 'none') return
    const seconds = playCallSound(audio.current, key, volume)
    await wait(seconds * 1000 + 250)
  }, [])

  const announce = useCallback((entry: TotemBoardEntry, b: TotemBoard) => {
    setFlashKey(callKey(entry))
    if (!b.sound) return
    audio.current = audio.current ?? getAudio()
    const volume = b.callVolume / 100
    queue.current = queue.current.then(async () => {
      // El mismo llamado (sonido + frase) se repite las veces elegidas; el audio de IA es siempre el mismo.
      // Cada vuelta espera a que termine todo el audio y recién ahí cuenta la pausa, dure lo que dure.
      for (let round = 0; round < b.callRepeat; round++) {
        if (round > 0) await wait(REPEAT_PAUSE_MS)
        await playSound(b, entry)
        if (b.voiceMode === 'ai' && entry.audioUrl) await playAudioUrl(entry.audioUrl, volume)
        else if (b.voiceMode !== 'off') await speak(entry.announcement, volume)
      }
      await wait(600)
    })
  }, [playSound])

  const refresh = useCallback(async () => {
    const next = await getTotemBoard()
    if (!next) { setOffline(true); return }
    setOffline(false)
    setBoard(next)
    // El llamado más viejo primero, así el último queda en pantalla.
    const fresh = next.called.filter((c) => !announced.current.has(callKey(c))).reverse()
    fresh.forEach((entry) => {
      announced.current.add(callKey(entry))
      announce(entry, next)
    })
  }, [announce])

  useEffect(() => {
    const timer = window.setInterval(() => { void refresh() }, REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [refresh])

  useEffect(() => {
    const tick = () => setNow(new Date())
    const first = window.setTimeout(tick, 0)
    const timer = window.setInterval(tick, 15_000)
    return () => { window.clearTimeout(first); window.clearInterval(timer) }
  }, [])

  useEffect(() => {
    if (!flashKey) return
    const timer = window.setTimeout(() => setFlashKey(null), 12_000)
    return () => window.clearTimeout(timer)
  }, [flashKey])


  const serverNow = new Date(board.now).getTime()
  const latest = board.called[0]
  const spotlight = latest && latest.calledAt && serverNow - new Date(latest.calledAt).getTime() < SPOTLIGHT_MS ? latest : null
  const recent = spotlight ? board.called.slice(1) : board.called
  const waiting = board.waiting.slice(0, MAX_WAITING_SHOWN)
  const moreWaiting = board.waitingCount - waiting.length

  if (!board.active) {
    return (
      <main className="totem-screen tvb">
        <div className="tvb-off">
          <ElvisLogo className="totem-logo" />
          <p className="totem-sub">Bienvenido. En breve te atendemos.</p>
        </div>
      </main>
    )
  }

  return (
    <main className="totem-screen tvb">
      <header className="tvb-bar">
        <ElvisLogo className="tvb-logo" />
        <h1 className="tvb-title">{board.title}</h1>
        <div className="tvb-right">
          {!board.sound
            ? <span className="tvb-ico is-off" title="Sonido apagado en la configuración"><VolumeOff aria-hidden /></span>
            : blocked
              ? <button type="button" className="tvb-ico tvb-unmute" aria-label="Habilitar el sonido" title="Tocá para habilitar el sonido" onClick={() => void audio.current?.resume()}><VolumeX aria-hidden /></button>
              : <span className="tvb-ico is-on" title="Sonido activado"><Volume2 aria-hidden /></span>}
          {status}
          <div className="tvb-clock" suppressHydrationWarning>{now ? clock(now) : ''}</div>
        </div>
      </header>

      <div className="tvb-body">
        <section className="tvb-main" aria-live="polite">
          <h2 className="tvb-label">{spotlight ? 'Llamando ahora' : 'Esperá tu código en esta pantalla'}</h2>
          {spotlight ? (
            <div key={callKey(spotlight)} className={`tvb-call ${flashKey === callKey(spotlight) ? 'is-new' : ''}`}>
              <div className="tvb-call-code">{spotlight.code}</div>
              {spotlight.label && <div className="tvb-call-name">{spotlight.label}</div>}
              <div className="tvb-call-where"><WhereText text={spotlight.screenText} place={spotlight.location || spotlight.advisor || ''} /></div>
              {spotlight.directions && <div className="tvb-call-directions">{spotlight.directions}</div>}
            </div>
          ) : (
            <div className="tvb-call tvb-call-idle">
              <div className="tvb-call-where">Cuando te llamemos, tu código va a aparecer acá.</div>
            </div>
          )}

          <h2 className="tvb-label">Llamados recientemente</h2>
          {recent.length === 0 ? (
            <p className="tvb-empty">Todavía nadie.</p>
          ) : (
            <ul className="tvb-recent">
              {recent.slice(0, 4).map((c) => (
                <li key={callKey(c)}>
                  <span className="tvb-code">{c.code}</span>
                  <span className="tvb-recent-meta">
                    {(c.location || c.advisor) && <span className="tvb-recent-place"><MapPin aria-hidden />{c.location || c.advisor}</span>}
                    {c.label && <span>{c.label}</span>}
                    {c.calledAt && <span className="tvb-ago">{ago(c.calledAt, serverNow)}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="tvb-side">
          <h2 className="tvb-label">Próximos <span className="tvb-count"><span>{board.waitingCount}</span></span></h2>
          {waiting.length === 0 ? (
            <p className="tvb-empty">No hay nadie esperando.</p>
          ) : (
            <ol className="tvb-queue">
              {waiting.map((w, index) => (
                <li key={w.id} className={index === 0 ? 'is-next' : ''}>
                  <span className="tvb-pos">{index + 1}</span>
                  <span className="tvb-code">{w.code}</span>
                  <span className="tvb-queue-meta">
                    {(w.label || w.location) && <small>{[w.label, w.location && `para ${w.location}`].filter(Boolean).join(' · ')}</small>}
                  </span>
                </li>
              ))}
            </ol>
          )}
          {moreWaiting > 0 && <p className="tvb-more">y {moreWaiting} más</p>}
        </aside>
      </div>

      <footer className="tvb-foot">
        <span>¿Todavía no te registraste? Usá el tótem de la entrada.</span>
        {offline && <span className="tvb-offline">Reconectando…</span>}
      </footer>

    </main>
  )
}
