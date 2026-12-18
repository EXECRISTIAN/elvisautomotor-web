'use client'

// Verificación anti-spam invisible. Al cargar la página pide un token al proveedor y lo cambia en
// el servidor por una cookie firmada; los formularios no tienen que hacer nada.
import { useEffect, useRef } from 'react'

type Provider = 'turnstile' | 'recaptcha'

declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, opts: Record<string, unknown>) => string; reset: (id?: string) => void }
    grecaptcha?: { ready: (cb: () => void) => void; execute: (key: string, opts: { action: string }) => Promise<string> }
  }
}

const RENEW_MS = 25 * 60 * 1000

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve()
    const script = document.createElement('script')
    script.src = src
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('No se pudo cargar la verificación'))
    document.head.appendChild(script)
  })
}

async function exchange(token: string) {
  await fetch('/api/captcha', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) }).catch(() => {})
}

export function Captcha({ provider, siteKey }: { provider: Provider; siteKey: string }) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined
    let cancelled = false
    if (provider === 'turnstile') {
      loadScript('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit').then(() => {
        const wait = setInterval(() => {
          if (cancelled || !window.turnstile || !box.current) return
          clearInterval(wait)
          const id = window.turnstile.render(box.current, {
            sitekey: siteKey,
            appearance: 'interaction-only',
            'refresh-expired': 'auto',
            callback: (token: string) => void exchange(token),
          })
          timer = setInterval(() => window.turnstile?.reset(id), RENEW_MS)
        }, 100)
      }).catch(() => {})
    } else {
      loadScript(`https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`).then(() => {
        const run = () => window.grecaptcha?.ready(() => { window.grecaptcha!.execute(siteKey, { action: 'submit' }).then(exchange).catch(() => {}) })
        if (!cancelled) run()
        timer = setInterval(run, RENEW_MS)
      }).catch(() => {})
    }
    return () => { cancelled = true; if (timer) clearInterval(timer) }
  }, [provider, siteKey])

  return provider === 'turnstile' ? <div ref={box} className="site-captcha" /> : null
}
