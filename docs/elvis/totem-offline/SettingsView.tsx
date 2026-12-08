import { useEffect, useRef, useState } from 'react'
import { TOTEM_ICONS } from '@/features/totem/TotemScreen'
import { CALL_SOUNDS, playCallSound } from '@/features/totem/sounds'
import { defaultSettings, loadSettings, saveSettings, THEMES, type Settings } from './settings'

const ICON_NAMES = Object.keys(TOTEM_ICONS)
const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
function move<T>(list: T[], i: number, d: number) { const j = i + d; if (j < 0 || j >= list.length) return list; const c = [...list]; [c[i], c[j]] = [c[j], c[i]]; return c }

function IconPick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="off-icons">
      {ICON_NAMES.map((n) => { const I = TOTEM_ICONS[n]; return <button key={n} type="button" title={n} className={value === n ? 'on' : ''} onClick={() => onChange(n)}><I /></button> })}
    </div>
  )
}

export function SettingsView() {
  const [s, setS] = useState<Settings>(loadSettings())
  const [saved, setSaved] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(false), 1500); return () => clearTimeout(t) }, [saved])
  const up = (patch: Partial<Settings>) => { const n = { ...s, ...patch }; setS(n); saveSettings(n); setSaved(true) }
  const sc = (k: keyof Settings['screens'], v: boolean) => up({ screens: { ...s.screens, [k]: v } })
  const L = s.layout
  const setButtons = (buttons: typeof L.buttons) => up({ layout: { ...L, buttons, groups: L.groups.map((g) => ({ ...g, buttons: g.buttons.filter((k) => buttons.some((b) => b.key === k)) })) } })
  const setGroups = (groups: typeof L.groups) => up({ layout: { ...L, groups } })
  const preview = (sound: string) => {
    audio.current ??= new AudioContext()
    void audio.current.resume(); playCallSound(audio.current, sound, s.volume / 100)
  }
  const loose = L.buttons.filter((b) => !L.groups.some((g) => g.buttons.includes(b.key)))

  return (
    <div className="off-rec off-set">
      <h1>Configuraciones</h1>
      <p>Todo se guarda solo, en este navegador. {saved && <b className="off-saved">✓ Guardado</b>}</p>

      <section><h2>Sonido de la Pantalla de turnos</h2>
        <label className="off-check"><input type="checkbox" checked={s.sound} onChange={(e) => up({ sound: e.target.checked })} /> Sonido activado</label>
        <div className={s.sound ? '' : 'off-dim'}>
          <h3>Sonido de llamada</h3>
          <div className="off-cat">
            {CALL_SOUNDS.filter((x) => x.value !== 'custom').map((x) => (
              <div key={x.value} className={`off-tile${s.callSound === x.value ? ' on' : ''}`}>
                <button type="button" className="off-tile-main" onClick={() => up({ callSound: x.value })}>{x.label}</button>
                {x.value !== 'none' && <button type="button" onClick={() => preview(x.value)}>▶ Probar</button>}
              </div>
            ))}
          </div>
          <label>Volumen: {s.volume}% <input type="range" min={10} max={100} step={5} value={s.volume} onChange={(e) => up({ volume: Number(e.target.value) })} /></label>
          <label>Repetir el llamado: <select value={s.repeat} onChange={(e) => up({ repeat: Number(e.target.value) })}>{[1, 2, 3].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'vez' : 'veces'}</option>)}</select></label>
        </div>
      </section>

      <section><h2>Tema de apariencia</h2>
        <div className="off-cat">
          {THEMES.map((t) => (
            <button key={t.key} type="button" className={`off-theme${s.theme === t.key ? ' on' : ''}`} onClick={() => up({ theme: t.key })}>
              <span className="off-swatch" style={{ background: t.vars['--t-bg'] ?? '#070707' }}>
                <i style={{ background: t.vars['--t-panel'] ?? '#121212' }} /><i style={{ background: t.vars['--t-neon'] ?? '#fff459' }} /><i style={{ background: t.vars['--t-fire'] ?? '#e83000' }} />
              </span>
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <section><h2>Pantallas del tótem</h2>
        <p className="off-empty">Activá o quitá cada pantalla. Se recorren en este orden.</p>
        <div className="off-screens">
          <div className="off-row"><b>1</b><span>Bienvenida (siempre)</span></div>
          <label className="off-row"><input type="checkbox" checked={s.screens.identify} onChange={(e) => sc('identify', e.target.checked)} /><span>¿Cómo te identificás? (DNI, celular o sin datos)</span></label>
          {s.screens.identify && <div className="off-sub">
            <label className="off-check"><input type="checkbox" checked={s.screens.dni} onChange={(e) => sc('dni', e.target.checked)} /> Con DNI</label>
            <label className="off-check"><input type="checkbox" checked={s.screens.phone} onChange={(e) => sc('phone', e.target.checked)} /> Con celular</label>
          </div>}
          <label className="off-row"><input type="checkbox" checked={s.screens.name} onChange={(e) => sc('name', e.target.checked)} /><span>¿Cómo te llamás?</span></label>
          <label className="off-row"><input type="checkbox" checked={s.screens.groups} onChange={(e) => sc('groups', e.target.checked)} /><span>Grupos (primero el grupo, después el botón)</span></label>
          <div className="off-row"><b>✓</b><span>Botones del motivo (siempre)</span></div>
          <label className="off-row"><input type="checkbox" checked={s.screens.vehicle} onChange={(e) => sc('vehicle', e.target.checked)} /><span>¿Qué auto traés? (solo en los botones que lo piden)</span></label>
          <div className="off-row"><b>✓</b><span>Gracias y código de turno (siempre)</span></div>
        </div>
        <h3>Volver al inicio si nadie toca la pantalla</h3>
        <label>Después de <select value={s.idleSeconds} onChange={(e) => up({ idleSeconds: Number(e.target.value) })}>
          {[15, 30, 45, 60, 90, 120, 180, 300].map((n) => <option key={n} value={n}>{n < 60 ? `${n} segundos` : n === 60 ? '1 minuto' : `${n / 60} minutos`}</option>)}
        </select> sin tocar. <span className="off-empty">(El conteo se reinicia con cada toque.)</span></label>
        <h3>Textos</h3>
        <label className="off-field">Título de bienvenida <input value={s.welcomeTitle} onChange={(e) => up({ welcomeTitle: e.target.value })} /></label>
        <label className="off-field">Subtítulo de bienvenida <input value={s.welcomeSubtitle} onChange={(e) => up({ welcomeSubtitle: e.target.value })} /></label>
        <label className="off-field">Mensaje final <input value={s.thankYouMessage} onChange={(e) => up({ thankYouMessage: e.target.value })} /></label>
      </section>

      <section><h2>Grupos</h2>
        <p className="off-empty">Ejemplo: un grupo "Asesor comercial" con todo lo de compra y venta. Un grupo con un solo botón pasa directo.</p>
        {L.groups.map((g, i) => (
          <div className="off-card" key={g.key}>
            <div className="off-card-head">
              <input className="off-title" value={g.label} onChange={(e) => setGroups(L.groups.map((x) => x.key === g.key ? { ...x, label: e.target.value } : x))} />
              <button onClick={() => setGroups(move(L.groups, i, -1))} title="Subir">↑</button>
              <button onClick={() => setGroups(move(L.groups, i, 1))} title="Bajar">↓</button>
              <button onClick={() => confirm(`¿Quitar el grupo "${g.label}"? Los botones no se borran.`) && setGroups(L.groups.filter((x) => x.key !== g.key))}>Quitar</button>
            </div>
            <label className="off-field">Descripción <input value={g.hint} onChange={(e) => setGroups(L.groups.map((x) => x.key === g.key ? { ...x, hint: e.target.value } : x))} /></label>
            <IconPick value={g.icon} onChange={(v) => setGroups(L.groups.map((x) => x.key === g.key ? { ...x, icon: v } : x))} />
            <div className="off-chips">
              {L.buttons.map((b) => (
                <label key={b.key} className={`off-chip${g.buttons.includes(b.key) ? ' on' : ''}`}>
                  <input type="checkbox" checked={g.buttons.includes(b.key)} onChange={(e) => setGroups(L.groups.map((x) => x.key === g.key ? { ...x, buttons: e.target.checked ? [...x.buttons, b.key] : x.buttons.filter((k) => k !== b.key) } : x))} />
                  {b.label}
                </label>
              ))}
            </div>
          </div>
        ))}
        {loose.length > 0 && s.screens.groups && L.groups.length > 0 && <p className="off-warn">Sin grupo (no aparecen en el tótem): {loose.map((b) => b.label).join(', ')}</p>}
        <button onClick={() => setGroups([...L.groups, { key: uid('g'), label: 'Nuevo grupo', hint: '', icon: 'asesor', buttons: [] }])}>+ Añadir grupo</button>
      </section>

      <section><h2>Botones (motivos de visita)</h2>
        {L.buttons.map((b, i) => (
          <div className="off-card" key={b.key}>
            <div className="off-card-head">
              <input className="off-title" value={b.label} onChange={(e) => setButtons(L.buttons.map((x) => x.key === b.key ? { ...x, label: e.target.value } : x))} />
              <button onClick={() => setButtons(move(L.buttons, i, -1))} title="Subir">↑</button>
              <button onClick={() => setButtons(move(L.buttons, i, 1))} title="Bajar">↓</button>
              <button onClick={() => confirm(`¿Quitar el botón "${b.label}"?`) && setButtons(L.buttons.filter((x) => x.key !== b.key))}>Quitar</button>
            </div>
            <label className="off-field">Descripción <input value={b.hint} onChange={(e) => setButtons(L.buttons.map((x) => x.key === b.key ? { ...x, hint: e.target.value } : x))} /></label>
            <label className="off-check"><input type="checkbox" checked={b.asksVehicle} onChange={(e) => setButtons(L.buttons.map((x) => x.key === b.key ? { ...x, asksVehicle: e.target.checked } : x))} /> Preguntar qué auto trae</label>
            <IconPick value={b.icon} onChange={(v) => setButtons(L.buttons.map((x) => x.key === b.key ? { ...x, icon: v } : x))} />
          </div>
        ))}
        <button onClick={() => setButtons([...L.buttons, { key: uid('b'), label: 'Nuevo botón', hint: '', icon: 'consulta', asksVehicle: false }])}>+ Añadir botón</button>
      </section>

      <button className="off-clear" onClick={() => { if (confirm('¿Volver toda la configuración a como venía?')) { const d = defaultSettings(); setS(d); saveSettings(d) } }}>Restablecer todo</button>
    </div>
  )
}
