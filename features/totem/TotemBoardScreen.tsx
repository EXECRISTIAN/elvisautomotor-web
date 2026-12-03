'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'

import { ElvisLogo } from '@/features/storefront/components/ElvisLogo'
import { getTotemBoard } from './actions'
import type { TotemBoard, TotemBoardEntry } from './options'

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

function callKey(entry: TotemBoardEntry) {
  return `${entry.id}:${entry.calledAt}`
}

/** "PC-004" → "P, C, 0, 0, 4": letras y números de a uno, como en un banco. */
function spokenCode(code: string) {
  return code.replace(/[^A-Z0-9]/gi, '').split('').join(', ')
}

function playChime(ctx: AudioContext) {
  const start = ctx.currentTime + 0.02
  ;[[880, 0], [660, 0.32]].forEach(([freq, offset]) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, start + offset)
    gain.gain.exponentialRampToValueAtTime(0.35, start + offset + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.6)
    osc.connect(gain).connect(ctx.destination)
    osc.start(start + offset)
    osc.stop(start + offset + 0.65)
  })
}

export function TotemBoardScreen({ initialBoard }: { initialBoard: TotemBoard }) {
  const [board, setBoard] = useState(initialBoard)
  const [offline, setOffline] = useState(false)
  const [now, setNow] = useState<Date | null>(null)
  const [soundOn, setSoundOn] = useState(false)
  const [flashKey, setFlashKey] = useState<string | null>(null)
  const audio = useRef<AudioContext | null>(null)
  // Llamados ya anunciados: los que estaban al abrir la pantalla no se vuelven a anunciar.
  const announced = useRef(new Set(initialBoard.called.map(callKey)))

  const announce = useCallback((entry: TotemBoardEntry) => {
    setFlashKey(callKey(entry))
    if (!soundOn || !board.sound) return
    if (audio.current) playChime(audio.current)
    if ('speechSynthesis' in window) {
      const who = entry.label ? `${entry.label}. ` : ''
      const where = entry.advisor ? `Te atiende ${entry.advisor}.` : 'Acercate, por favor.'
      const utterance = new SpeechSynthesisUtterance(`Turno ${spokenCode(entry.code)}. ${who}${where}`)
      utterance.lang = 'es-AR'
      utterance.rate = 0.9
      window.setTimeout(() => window.speechSynthesis.speak(utterance), 900)
    }
  }, [soundOn, board.sound])

  const refresh = useCallback(async () => {
    const next = await getTotemBoard()
    if (!next) { setOffline(true); return }
    setOffline(false)
    setBoard(next)
    // El llamado más viejo primero, así el último queda en pantalla.
    const fresh = next.called.filter((c) => !announced.current.has(callKey(c))).reverse()
    fresh.forEach((entry, index) => {
      announced.current.add(callKey(entry))
      window.setTimeout(() => announce(entry), index * 5000)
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

  function enableSound() {
    try {
      audio.current = audio.current ?? new AudioContext()
      void audio.current.resume()
      playChime(audio.current)
    } catch { /* sin audio: la pantalla funciona igual */ }
    setSoundOn(true)
  }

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
        <div className="tvb-clock" suppressHydrationWarning>{now ? clock(now) : ''}</div>
      </header>

      <div className="tvb-body">
        <section className="tvb-main" aria-live="polite">
          <h2 className="tvb-label">{spotlight ? 'Llamando ahora' : 'Esperá tu código en esta pantalla'}</h2>
          {spotlight ? (
            <div key={callKey(spotlight)} className={`tvb-call ${flashKey === callKey(spotlight) ? 'is-new' : ''}`}>
              <div className="tvb-call-code">{spotlight.code}</div>
              {spotlight.label && <div className="tvb-call-name">{spotlight.label}</div>}
              <div className="tvb-call-where">{spotlight.advisor ? <>Te atiende <b>{spotlight.advisor}</b></> : 'Acercate, por favor'}</div>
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
              {recent.slice(0, 8).map((c) => (
                <li key={callKey(c)}>
                  <span className="tvb-code">{c.code}</span>
                  <span className="tvb-recent-meta">
                    {c.label && <span>{c.label}</span>}
                    <span>{[c.advisor, c.calledAt ? clock(new Date(c.calledAt)) : ''].filter(Boolean).join(' · ')}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="tvb-side">
          <h2 className="tvb-label">Próximos <span className="tvb-count">{board.waitingCount}</span></h2>
          {waiting.length === 0 ? (
            <p className="tvb-empty">No hay nadie esperando.</p>
          ) : (
            <ol className="tvb-queue">
              {waiting.map((w, index) => (
                <li key={w.id} className={index === 0 ? 'is-next' : ''}>
                  <span className="tvb-pos">{index + 1}</span>
                  <span className="tvb-code">{w.code}</span>
                  <span className="tvb-queue-meta">{w.label || w.reasonLabel}</span>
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

      {board.sound && !soundOn && (
        <button type="button" className="tvb-sound" onClick={enableSound}>
          <Volume2 aria-hidden /> Tocá para activar el sonido
        </button>
      )}
    </main>
  )
}
