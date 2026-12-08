import { useEffect, useRef, useState } from 'react'
import { TOTEM_ICONS } from '@/features/totem/TotemScreen'
import { CALL_SOUNDS, playCallSound } from '@/features/totem/sounds'
import { allThemes, defaultSettings, loadSettings, saveSettings, type Settings, type Theme } from './settings'

const COLOR_FIELDS: [string, string, string][] = [
  ['--t-bg', 'Fondo', '#070707'], ['--t-panel', 'Tarjetas', '#121212'], ['--t-line', 'Bordes', '#2a2a2a'],
  ['--t-ink', 'Texto', '#f5f3ee'], ['--t-neon', 'Color principal', '#fff459'], ['--t-fire', 'Color secundario', '#e83000'],
]
function readFile(f: File) { return new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = bad; r.readAsDataURL(f) }) }
/** Achica la imagen para que entre en el navegador (logo en PNG, fondo en JPG). */
async function shrinkImage(f: File, max: number, type: 'image/png' | 'image/jpeg') {
  const url = await readFile(f)
  const img = new Image(); img.src = url; await img.decode()
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL(type, 0.85)
}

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
  const up = (patch: Partial<Settings>) => {
    const n = { ...s, ...patch }
    if (!saveSettings(n)) { alert('No hay lugar en el navegador para guardar esto. Probá con una imagen o un sonido más liviano, o quitá alguno.'); saveSettings(s); return }
    setS(n); setSaved(true)
  }
  const [draft, setDraft] = useState<Theme | null>(null)
  const [busy, setBusy] = useState('')
  async function addSound(f: File | undefined) {
    if (!f) return
    if (f.size > 2_000_000) { alert('El sonido pesa más de 2 MB. Usá uno más corto (lo ideal: menos de 5 segundos).'); return }
    setBusy('sound')
    try {
      const data = await readFile(f)
      audio.current ??= new AudioContext()
      const buf = await audio.current.decodeAudioData(await f.arrayBuffer())
      const key = uid('propio')
      up({ customSounds: [...s.customSounds, { key, label: f.name.replace(/\.[^.]+$/, ''), data, seconds: Math.round(buf.duration * 10) / 10 }], callSound: key })
    } catch { alert('No se pudo leer ese archivo de sonido. Probá con un MP3 o WAV.') }
    setBusy('')
  }
  async function setImage(kind: 'logo' | 'background', f: File | undefined) {
    if (!f) return
    setBusy(kind)
    try { up({ images: { ...s.images, [kind]: kind === 'logo' ? await shrinkImage(f, 800, 'image/png') : await shrinkImage(f, 1920, 'image/jpeg') } }) }
    catch { alert('No se pudo leer esa imagen.') }
    setBusy('')
  }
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
            {s.customSounds.map((x) => (
              <div key={x.key} className={`off-tile${s.callSound === x.key ? ' on' : ''}`}>
                <button type="button" className="off-tile-main" onClick={() => up({ callSound: x.key })}>{x.label} <small>(propio)</small></button>
                <button type="button" onClick={() => preview(x.key)}>▶</button>
                <button type="button" title="Quitar" onClick={() => confirm(`¿Quitar "${x.label}"?`) && up({ customSounds: s.customSounds.filter((c) => c.key !== x.key), callSound: s.callSound === x.key ? 'chime' : s.callSound })}>✕</button>
              </div>
            ))}
          </div>
          <label className="off-upload">{busy === 'sound' ? 'Cargando…' : '+ Subir un sonido propio (MP3 o WAV, hasta 2 MB)'}
            <input type="file" accept="audio/*" onChange={(e) => { void addSound(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          <label>Volumen: {s.volume}% <input type="range" min={10} max={100} step={5} value={s.volume} onChange={(e) => up({ volume: Number(e.target.value) })} /></label>
          <label>Repetir el llamado: <select value={s.repeat} onChange={(e) => up({ repeat: Number(e.target.value) })}>{[1, 2, 3].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'vez' : 'veces'}</option>)}</select></label>
        </div>
      </section>

      <section><h2>Tema de apariencia</h2>
        <div className="off-cat">
          {allThemes(s).map((t) => (
            <button key={t.key} type="button" className={`off-theme${s.theme === t.key ? ' on' : ''}`} onClick={() => up({ theme: t.key })}>
              <span className="off-swatch" style={{ background: t.vars['--t-bg'] ?? '#070707' }}>
                <i style={{ background: t.vars['--t-panel'] ?? '#121212' }} /><i style={{ background: t.vars['--t-neon'] ?? '#fff459' }} /><i style={{ background: t.vars['--t-fire'] ?? '#e83000' }} />
              </span>
              {t.label}
              {t.key.startsWith('propio-') && <span className="off-theme-tools">
                <span role="button" onClick={(e) => { e.stopPropagation(); setDraft(t) }}>Editar</span>
                <span role="button" onClick={(e) => { e.stopPropagation(); if (confirm(`¿Quitar el tema "${t.label}"?`)) up({ customThemes: s.customThemes.filter((c) => c.key !== t.key), theme: s.theme === t.key ? 'elvis' : s.theme }) }}>Quitar</span>
              </span>}
            </button>
          ))}
        </div>
        {!draft && <button onClick={() => setDraft({ key: uid('propio'), label: 'Mi tema', vars: Object.fromEntries(COLOR_FIELDS.map(([k, , d]) => [k, d])) })}>+ Crear un tema propio</button>}
        {draft && (
          <div className="off-card">
            <label className="off-field">Nombre del tema <input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} /></label>
            <div className="off-colors">
              {COLOR_FIELDS.map(([k, name, d]) => (
                <label key={k} className="off-color"><input type="color" value={draft.vars[k] ?? d} onChange={(e) => setDraft({ ...draft, vars: { ...draft.vars, [k]: e.target.value } })} />{name}</label>
              ))}
            </div>
            <div className="off-theme-preview" style={{ background: draft.vars['--t-bg'], color: draft.vars['--t-ink'] }}>
              <div style={{ background: draft.vars['--t-panel'], border: `1px solid ${draft.vars['--t-line']}` }}>
                <b style={{ color: draft.vars['--t-ink'] }}>Comprar un auto</b><span style={{ color: draft.vars['--t-ink'], opacity: .7 }}>0 km o usado</span>
              </div>
              <i style={{ background: draft.vars['--t-neon'] }}>Tocá para empezar</i>
              <i style={{ background: draft.vars['--t-fire'] }}>1</i>
            </div>
            <button onClick={() => {
              const t = { ...draft, vars: { ...draft.vars, '--t-panel-2': draft.vars['--t-panel'], '--t-mute': draft.vars['--t-ink'] + 'aa' } }
              up({ customThemes: [...s.customThemes.filter((c) => c.key !== t.key), t], theme: t.key }); setDraft(null)
            }}>Guardar y usar este tema</button>
            <button onClick={() => setDraft(null)}>Cancelar</button>
          </div>
        )}
      </section>

      <section><h2>Imágenes propias</h2>
        <div className="off-images">
          <div className="off-card">
            <h3>Logo</h3>
            <p className="off-empty">Reemplaza el logo de Elvis en el tótem y en la Pantalla de turnos. Mejor un PNG con fondo transparente.</p>
            <div className="off-img-prev">{s.images.logo ? <img src={s.images.logo} alt="Logo propio" /> : <span>Logo de Elvis (original)</span>}</div>
            <label className="off-upload">{busy === 'logo' ? 'Cargando…' : s.images.logo ? 'Cambiar logo' : '+ Subir logo'}<input type="file" accept="image/*" onChange={(e) => { void setImage('logo', e.target.files?.[0]); e.target.value = '' }} /></label>
            {s.images.logo && <button onClick={() => up({ images: { ...s.images, logo: '' } })}>Volver al logo original</button>}
          </div>
          <div className="off-card">
            <h3>Fondo de la bienvenida</h3>
            <p className="off-empty">Una foto de la agencia o de un auto detrás de la pantalla del tótem.</p>
            <div className="off-img-prev">{s.images.background ? <img src={s.images.background} alt="Fondo propio" style={{ filter: `brightness(${1 - s.images.backgroundDim / 100})` }} /> : <span>Sin imagen de fondo</span>}</div>
            <label className="off-upload">{busy === 'background' ? 'Cargando…' : s.images.background ? 'Cambiar imagen' : '+ Subir imagen'}<input type="file" accept="image/*" onChange={(e) => { void setImage('background', e.target.files?.[0]); e.target.value = '' }} /></label>
            {s.images.background && <>
              <label>Oscurecer la imagen para que se lea el texto: {s.images.backgroundDim}% <input type="range" min={0} max={90} step={5} value={s.images.backgroundDim} onChange={(e) => up({ images: { ...s.images, backgroundDim: Number(e.target.value) } })} /></label>
              <button onClick={() => up({ images: { ...s.images, background: '' } })}>Quitar imagen</button>
            </>}
          </div>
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
