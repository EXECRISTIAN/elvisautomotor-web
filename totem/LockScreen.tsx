import { useState } from 'react'
import { Smartphone } from 'lucide-react'
import { checkTotp, hashPassword } from './lock'
import { PinPad } from './PinPad'
import type { Settings } from './settings'

/** Pide la contraseña (o el código de Google Authenticator) antes de mostrar Configuraciones. */
export function LockScreen({ s, onUnlock, onCancel, title = "Configuraciones" }: { s: Settings; onUnlock: () => void; onCancel: () => void; title?: string }) {
  const sec = s.security
  const [useApp, setUseApp] = useState(false)
  const [fails, setFails] = useState(0)
  const [waitUntil, setWaitUntil] = useState(0)
  const fail = (msg: string) => {
    const n = fails + 1; setFails(n)
    if (n >= 5) { setWaitUntil(Date.now() + 30_000); setFails(0); return 'Demasiados intentos. Esperá 30 segundos.' }
    return msg
  }
  const blocked = () => (Date.now() < waitUntil ? 'Esperá unos segundos antes de probar de nuevo.' : '')
  return (
    <div className="sec-lock">
      {useApp ? (
        <PinPad key="app" title="Código de la aplicación" hint="Los 6 números que muestra Google Authenticator" minLen={6} maxLen={6} onCancel={onCancel}
          onSubmit={(c) => blocked() || (checkTotp(sec.totpSecret, c) ? onUnlock() : fail('Código incorrecto.'))}
          extra={<button className="pin-alt" onClick={() => setUseApp(false)}>Usar la contraseña</button>} />
      ) : (
        <PinPad key="pw" title={title} hint="Ingresá la contraseña" onCancel={onCancel}
          onSubmit={(c) => blocked() || (hashPassword(c, sec.salt) === sec.hash ? onUnlock() : fail('Contraseña incorrecta.'))}
          extra={sec.totp ? <button className="pin-alt" onClick={() => setUseApp(true)}><Smartphone /> ¿Te olvidaste? Usá el código de Google Authenticator</button> : undefined} />
      )}
    </div>
  )
}
