'use client'

// Burbuja de chat con el asistente de IA (módulo integrations.aiAssistant).
import { useEffect, useRef, useState } from 'react'
import { Bot, Send, X } from 'lucide-react'

import { trackEvent } from './track'

type Message = { role: 'user' | 'assistant'; content: string }

function linkify(text: string) {
  return text.split(/(\/[a-z0-9-]+(?:\/[A-Za-z0-9_-]+)?)/g).map((part, i) =>
    /^\/[a-z0-9-]+/.test(part) ? <a key={i} href={part}>{part}</a> : part,
  )
}

export function Assistant({ name, greeting }: { name: string; greeting: string }) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }) }, [messages, busy, open])

  async function send(event: React.FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || busy) return
    const next = [...messages, { role: 'user' as const, content: text }]
    setMessages(next)
    setDraft('')
    setBusy(true)
    setError('')
    if (messages.length === 0) trackEvent('assistant_start')
    try {
      const response = await fetch('/api/asistente', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: next }) })
      const body = await response.json().catch(() => ({}))
      if (!response.ok || !body.reply) throw new Error(body.error || 'No pude responder ahora.')
      setMessages([...next, { role: 'assistant', content: String(body.reply) }])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pude responder ahora.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="site-assistant">
      {open && (
        <section className="site-assistant-panel" aria-label={`Chat con ${name}`}>
          <header>
            <span><Bot aria-hidden /> {name}</span>
            <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar chat"><X aria-hidden /></button>
          </header>
          <div className="site-assistant-list" ref={list}>
            {greeting && <p className="site-assistant-msg" data-role="assistant">{greeting}</p>}
            {messages.map((message, i) => (
              <p key={i} className="site-assistant-msg" data-role={message.role}>{message.role === 'assistant' ? linkify(message.content) : message.content}</p>
            ))}
            {busy && <p className="site-assistant-msg" data-role="assistant" aria-live="polite">Escribiendo…</p>}
            {error && <p className="site-assistant-error" role="alert">{error}</p>}
          </div>
          <form onSubmit={send} name="asistente">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={800} placeholder="Escribe tu pregunta" aria-label="Tu pregunta" />
            <button type="submit" disabled={busy || !draft.trim()} aria-label="Enviar"><Send aria-hidden /></button>
          </form>
          <small>Respuestas automáticas generadas con IA: pueden tener errores.</small>
        </section>
      )}
      <button type="button" className="site-assistant-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={open ? 'Cerrar chat' : `Hablar con ${name}`}>
        {open ? <X aria-hidden /> : <Bot aria-hidden />}
      </button>
    </div>
  )
}
