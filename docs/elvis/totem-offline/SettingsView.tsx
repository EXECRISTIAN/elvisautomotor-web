import { useEffect, useRef, useState, type ReactNode } from 'react'
import { SecurityTab } from './SecurityTab'
import { ArrowDown, Lock, ArrowUp, Check, ChevronLeft, ChevronRight, Image as ImageIcon, LayoutGrid, Layers, Monitor, Palette, Play, Plus, RotateCcw, Trash2, Upload, Volume2, X } from 'lucide-react'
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
    <div className="cfg-icons">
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
  const [tab, setTab] = useState<TabKey>(() => { try { return (sessionStorage.getItem('off-tab') as TabKey) || 'sound' } catch { return 'sound' } })
  const [ask, setAsk] = useState<{ text: string; yes: string; run: () => void } | null>(null)
  const [openBtn, setOpenBtn] = useState<string | null>(null)
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  useEffect(() => { try { sessionStorage.setItem('off-tab', tab) } catch {} }, [tab])
  const confirmThen = (text: string, yes: string, run: () => void) => setAsk({ text, yes, run })
  const editBtn = (key: string, patch: Partial<typeof L.buttons[number]>) => setButtons(L.buttons.map((x) => (x.key === key ? { ...x, ...patch } : x)))
  const editGroup = (key: string, patch: Partial<typeof L.groups[number]>) => setGroups(L.groups.map((x) => (x.key === key ? { ...x, ...patch } : x)))

  const TABS: { key: TabKey; label: string; icon: ReactNode }[] = [
    { key: 'sound', label: 'Sonido', icon: <Volume2 /> },
    { key: 'look', label: 'Apariencia', icon: <Palette /> },
    { key: 'images', label: 'Imágenes', icon: <ImageIcon /> },
    { key: 'screens', label: 'Pantallas', icon: <Monitor /> },
    { key: 'groups', label: 'Grupos', icon: <Layers /> },
    { key: 'buttons', label: 'Botones', icon: <LayoutGrid /> },
    { key: 'security', label: 'Seguridad', icon: <Lock /> },
  ]

  return (
    <div className="cfg">
      <header className="cfg-head">
        <h1>Configuraciones</h1>
        <span className={`cfg-saved${saved ? ' on' : ''}`}><Check /> Guardado</span>
      </header>
      <nav className="cfg-tabs">
        {TABS.map((t) => <button key={t.key} className={tab === t.key ? 'on' : ''} onClick={() => setTab(t.key)}>{t.icon}<span>{t.label}</span></button>)}
      </nav>

      <main className="cfg-body">
        {tab === 'sound' && <>
          <Toggle label="Sonido en la Pantalla de turnos" hint="Suena cada vez que se llama un turno" on={s.sound} set={(v) => up({ sound: v })} />
          <div className={s.sound ? '' : 'cfg-dim'}>
            <h2>Sonido de llamada</h2>
            <div className="cfg-grid">
              {[...CALL_SOUNDS.filter((x) => x.value !== 'custom').map((x) => ({ key: x.value as string, label: x.label, own: false })), ...s.customSounds.map((x) => ({ key: x.key, label: x.label, own: true }))].map((x) => (
                <div key={x.key} className={`cfg-pick${s.callSound === x.key ? ' on' : ''}`}>
                  <button className="cfg-pick-main" onClick={() => up({ callSound: x.key })}>
                    <span className="cfg-radio">{s.callSound === x.key && <Check />}</span>
                    <span>{x.label.replace(' (grabación real)', '')}{x.label.includes('grabación real') && <small>Grabación real</small>}{x.own && <small>Propio</small>}</span>
                  </button>
                  {x.key !== 'none' && <button className="cfg-icon-btn" aria-label="Probar" onClick={() => preview(x.key)}><Play /></button>}
                  {x.own && <button className="cfg-icon-btn" aria-label="Quitar" onClick={() => confirmThen(`¿Quitar el sonido "${x.label}"?`, 'Quitar', () => up({ customSounds: s.customSounds.filter((c) => c.key !== x.key), callSound: s.callSound === x.key ? 'chime' : s.callSound }))}><Trash2 /></button>}
                </div>
              ))}
              <label className="cfg-pick cfg-add"><Upload /><span>{busy === 'sound' ? 'Cargando…' : 'Subir un sonido propio'}<small>MP3 o WAV, hasta 2 MB</small></span>
                <input type="file" accept="audio/*" onChange={(e) => { void addSound(e.target.files?.[0]); e.target.value = '' }} />
              </label>
            </div>
            <Stepper label="Volumen" value={s.volume} min={10} max={100} step={10} show={(v) => `${v}%`} set={(v) => up({ volume: v })} />
            <Choice label="Repetir el llamado" value={s.repeat} options={[[1, '1 vez'], [2, '2 veces'], [3, '3 veces']]} set={(v) => up({ repeat: v })} />
          </div>
        </>}

        {tab === 'look' && <>
          <h2>Tema de apariencia</h2>
          <div className="cfg-grid">
            {allThemes(s).map((t) => (
              <div key={t.key} className={`cfg-theme${s.theme === t.key ? ' on' : ''}`}>
                <button className="cfg-theme-main" onClick={() => up({ theme: t.key })}>
                  <span className="cfg-swatch" style={{ background: t.vars['--t-bg'] ?? '#070707' }}>
                    <i style={{ background: t.vars['--t-panel'] ?? '#121212' }} /><i style={{ background: t.vars['--t-neon'] ?? '#fff459' }} /><i style={{ background: t.vars['--t-fire'] ?? '#e83000' }} />
                  </span>
                  <span className="cfg-theme-name"><span className="cfg-radio">{s.theme === t.key && <Check />}</span>{t.label}</span>
                </button>
                {t.key.startsWith('propio-') && <div className="cfg-row-btns">
                  <button onClick={() => setDraft(t)}>Editar</button>
                  <button onClick={() => confirmThen(`¿Quitar el tema "${t.label}"?`, 'Quitar', () => up({ customThemes: s.customThemes.filter((c) => c.key !== t.key), theme: s.theme === t.key ? 'elvis' : s.theme }))}><Trash2 /></button>
                </div>}
              </div>
            ))}
            {!draft && <button className="cfg-pick cfg-add" onClick={() => setDraft({ key: uid('propio'), label: 'Mi tema', vars: Object.fromEntries(COLOR_FIELDS.map(([k, , d]) => [k, d])) })}><Plus /><span>Crear un tema propio<small>Elegí tus colores</small></span></button>}
          </div>
          {draft && (
            <div className="cfg-card">
              <h2>{s.customThemes.some((c) => c.key === draft.key) ? 'Editar tema' : 'Nuevo tema'}</h2>
              <label className="cfg-field"><span>Nombre</span><input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} /></label>
              <div className="cfg-colors">
                {COLOR_FIELDS.map(([k, name, d]) => (
                  <label key={k} className="cfg-color"><input type="color" value={draft.vars[k] ?? d} onChange={(e) => setDraft({ ...draft, vars: { ...draft.vars, [k]: e.target.value } })} /><span>{name}</span></label>
                ))}
              </div>
              <div className="cfg-preview" style={{ background: draft.vars['--t-bg'], color: draft.vars['--t-ink'] }}>
                <div style={{ background: draft.vars['--t-panel'], border: `2px solid ${draft.vars['--t-line']}` }}><b>Comprar un auto</b><span>0 km o usado</span></div>
                <i style={{ background: draft.vars['--t-neon'] }}>Tocá para empezar</i>
                <i style={{ background: draft.vars['--t-fire'], color: '#fff' }}>1</i>
              </div>
              <div className="cfg-actions">
                <button className="cfg-ghost" onClick={() => setDraft(null)}>Cancelar</button>
                <button className="cfg-primary" onClick={() => {
                  const t = { ...draft, vars: { ...draft.vars, '--t-panel-2': draft.vars['--t-panel'], '--t-mute': draft.vars['--t-ink'] + 'aa' } }
                  up({ customThemes: [...s.customThemes.filter((c) => c.key !== t.key), t], theme: t.key }); setDraft(null)
                }}><Check /> Guardar y usar</button>
              </div>
            </div>
          )}
        </>}

        {tab === 'images' && <div className="cfg-two">
          <ImageCard title="Logo" hint="Reemplaza el logo de Elvis en el tótem y en la Pantalla de turnos. Mejor PNG con fondo transparente."
            src={s.images.logo} busy={busy === 'logo'} pick={(f) => void setImage('logo', f)} clear={() => up({ images: { ...s.images, logo: '' } })} clearLabel="Volver al logo original" />
          <ImageCard title="Fondo de la bienvenida" hint="Una foto de la agencia o de un auto detrás de la pantalla de inicio."
            src={s.images.background} dim={s.images.backgroundDim} busy={busy === 'background'} pick={(f) => void setImage('background', f)} clear={() => up({ images: { ...s.images, background: '' } })} clearLabel="Quitar imagen">
            {s.images.background && <Stepper label="Oscurecer" value={s.images.backgroundDim} min={0} max={90} step={10} show={(v) => `${v}%`} set={(v) => up({ images: { ...s.images, backgroundDim: v } })} />}
          </ImageCard>
        </div>}

        {tab === 'screens' && <>
          <h2>Pantallas del tótem</h2>
          <p className="cfg-hint">Se recorren en este orden. Las que están apagadas se saltean.</p>
          <div className="cfg-flow">
            <Fixed n="1" label="Bienvenida" />
            <Toggle label="¿Cómo te identificás?" hint="DNI, celular o sin datos" on={s.screens.identify} set={(v) => sc('identify', v)} />
            {s.screens.identify && <div className="cfg-indent">
              <Toggle small label="Con DNI" on={s.screens.dni} set={(v) => sc('dni', v)} />
              <Toggle small label="Con celular" on={s.screens.phone} set={(v) => sc('phone', v)} />
              <Toggle small label="Sin datos" hint="Solo avisa que llegó" on={s.screens.anonymous !== false} set={(v) => sc('anonymous', v)} />
            </div>}
            <Toggle label="¿Cómo te llamás?" on={s.screens.name} set={(v) => sc('name', v)} />
            <div className="cfg-modes">
              <b>¿Cómo se muestran los motivos?</b>
              <div>
                <button className={s.reasonsMode === 'all' ? 'on' : ''} onClick={() => up({ reasonsMode: 'all' })}>
                  <span className="cfg-mode-pic all">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</span>
                  <span><b>Todos juntos</b><small>Versión clásica: todos los botones en una sola pantalla</small></span>
                </button>
                <button className={s.reasonsMode === 'groups' ? 'on' : ''} onClick={() => up({ reasonsMode: 'groups' })}>
                  <span className="cfg-mode-pic groups">{Array.from({ length: 4 }, (_, i) => <i key={i} />)}</span>
                  <span><b>Por grupos</b><small>Primero el grupo, después el botón (se arman en la pestaña Grupos)</small></span>
                </button>
              </div>
            </div>
            <Toggle label="¿Qué auto traés?" hint="Solo en los botones que lo piden" on={s.screens.vehicle} set={(v) => sc('vehicle', v)} />
            <Fixed n="✓" label="Gracias y código de turno" />
          </div>
          <Choice label="Volver al inicio si nadie toca la pantalla" value={s.idleSeconds} options={[[15, '15 s'], [30, '30 s'], [45, '45 s'], [60, '1 min'], [120, '2 min'], [300, '5 min']]} set={(v) => up({ idleSeconds: v })} />
          <h2>Textos</h2>
          <label className="cfg-field"><span>Título de bienvenida</span><input value={s.welcomeTitle} onChange={(e) => up({ welcomeTitle: e.target.value })} /></label>
          <label className="cfg-field"><span>Subtítulo de bienvenida</span><input value={s.welcomeSubtitle} onChange={(e) => up({ welcomeSubtitle: e.target.value })} /></label>
          <label className="cfg-field"><span>Mensaje final</span><input value={s.thankYouMessage} onChange={(e) => up({ thankYouMessage: e.target.value })} /></label>
        </>}

        {tab === 'groups' && <>
          <p className="cfg-hint">Ejemplo: un grupo "Asesor comercial" con todo lo de compra y venta. Un grupo con un solo botón pasa directo.{s.reasonsMode !== 'groups' && ' Ahora el tótem muestra todos los botones juntos: para usar los grupos, elegí "Por grupos" en Pantallas.'}</p>
          {loose.length > 0 && s.reasonsMode === 'groups' && L.groups.length > 0 && <p className="cfg-warn">Sin grupo (no aparecen en el tótem): {loose.map((b) => b.label).join(', ')}</p>}
          {L.groups.map((g, i) => {
            const Icon = TOTEM_ICONS[g.icon] ?? Layers
            const open = openGroup === g.key
            return (
              <div key={g.key} className={`cfg-item${open ? ' open' : ''}`}>
                <div className="cfg-item-head">
                  <button className="cfg-item-main" onClick={() => setOpenGroup(open ? null : g.key)}>
                    <Icon className="cfg-item-icon" /><span><b>{g.label || 'Sin nombre'}</b><small>{g.buttons.length} {g.buttons.length === 1 ? 'botón' : 'botones'}</small></span>
                    <ChevronRight className="cfg-chev" />
                  </button>
                  <Order i={i} n={L.groups.length} move={(d) => setGroups(move(L.groups, i, d))} />
                </div>
                {open && <div className="cfg-item-body">
                  <label className="cfg-field"><span>Nombre</span><input value={g.label} onChange={(e) => editGroup(g.key, { label: e.target.value })} /></label>
                  <label className="cfg-field"><span>Descripción</span><input value={g.hint} onChange={(e) => editGroup(g.key, { hint: e.target.value })} /></label>
                  <h3>Ícono</h3><IconPick value={g.icon} onChange={(v) => editGroup(g.key, { icon: v })} />
                  <h3>Botones de este grupo</h3>
                  <div className="cfg-chips">
                    {L.buttons.map((b) => {
                      const on = g.buttons.includes(b.key)
                      return <button key={b.key} className={`cfg-chip${on ? ' on' : ''}`} onClick={() => editGroup(g.key, { buttons: on ? g.buttons.filter((k) => k !== b.key) : [...g.buttons, b.key] })}>{on ? <Check /> : <Plus />}{b.label}</button>
                    })}
                  </div>
                  <button className="cfg-danger" onClick={() => confirmThen(`¿Quitar el grupo "${g.label}"? Los botones no se borran.`, 'Quitar grupo', () => setGroups(L.groups.filter((x) => x.key !== g.key)))}><Trash2 /> Quitar grupo</button>
                </div>}
              </div>
            )
          })}
          <button className="cfg-big-add" onClick={() => { const key = uid('g'); setGroups([...L.groups, { key, label: 'Nuevo grupo', hint: '', icon: 'asesor', buttons: [] }]); setOpenGroup(key) }}><Plus /> Añadir grupo</button>
        </>}

        {tab === 'buttons' && <>
          <p className="cfg-hint">Los motivos de visita que la persona puede tocar en el tótem.</p>
          {L.buttons.map((b, i) => {
            const Icon = TOTEM_ICONS[b.icon] ?? LayoutGrid
            const open = openBtn === b.key
            return (
              <div key={b.key} className={`cfg-item${open ? ' open' : ''}`}>
                <div className="cfg-item-head">
                  <button className="cfg-item-main" onClick={() => setOpenBtn(open ? null : b.key)}>
                    <Icon className="cfg-item-icon" /><span><b>{b.label || 'Sin nombre'}</b><small>{b.hint || 'Sin descripción'}</small></span>
                    <ChevronRight className="cfg-chev" />
                  </button>
                  <Order i={i} n={L.buttons.length} move={(d) => setButtons(move(L.buttons, i, d))} />
                </div>
                {open && <div className="cfg-item-body">
                  <label className="cfg-field"><span>Texto del botón</span><input value={b.label} onChange={(e) => editBtn(b.key, { label: e.target.value })} /></label>
                  <label className="cfg-field"><span>Descripción</span><input value={b.hint} onChange={(e) => editBtn(b.key, { hint: e.target.value })} /></label>
                  <Toggle small label="Preguntar qué auto trae" on={b.asksVehicle} set={(v) => editBtn(b.key, { asksVehicle: v })} />
                  <h3>Ícono</h3><IconPick value={b.icon} onChange={(v) => editBtn(b.key, { icon: v })} />
                  <button className="cfg-danger" onClick={() => confirmThen(`¿Quitar el botón "${b.label}"?`, 'Quitar botón', () => setButtons(L.buttons.filter((x) => x.key !== b.key)))}><Trash2 /> Quitar botón</button>
                </div>}
              </div>
            )
          })}
          <button className="cfg-big-add" onClick={() => { const key = uid('b'); setButtons([...L.buttons, { key, label: 'Nuevo botón', hint: '', icon: 'consulta', asksVehicle: false }]); setOpenBtn(key) }}><Plus /> Añadir botón</button>
        </>}

        {tab === 'security' && <SecurityTab s={s} up={up} Toggle={Toggle} />}

        <button className="cfg-reset" onClick={() => confirmThen('¿Volver toda la configuración a como venía de fábrica? Se pierden los sonidos, temas e imágenes propios.', 'Restablecer', () => { const d = defaultSettings(); setS(d); saveSettings(d) })}><RotateCcw /> Restablecer todo</button>
      </main>

      {ask && <div className="cfg-modal" onClick={() => setAsk(null)}>
        <div className="cfg-modal-box" onClick={(e) => e.stopPropagation()}>
          <p>{ask.text}</p>
          <div className="cfg-actions">
            <button className="cfg-ghost" onClick={() => setAsk(null)}><X /> Cancelar</button>
            <button className="cfg-danger-solid" onClick={() => { ask.run(); setAsk(null) }}><Trash2 /> {ask.yes}</button>
          </div>
        </div>
      </div>}
    </div>
  )
}

type TabKey = 'sound' | 'look' | 'images' | 'screens' | 'groups' | 'buttons' | 'security'

function Toggle({ label, hint, on, set, small }: { label: string; hint?: string; on: boolean; set: (v: boolean) => void; small?: boolean }) {
  return (
    <button role="switch" aria-checked={on} className={`cfg-toggle${on ? ' on' : ''}${small ? ' small' : ''}`} onClick={() => set(!on)}>
      <span><b>{label}</b>{hint && <small>{hint}</small>}</span>
      <i className="cfg-switch"><i /></i>
    </button>
  )
}
function Fixed({ n, label }: { n: string; label: string }) {
  return <div className="cfg-fixed"><span>{n}</span><b>{label}</b><small>Siempre</small></div>
}
function Stepper({ label, value, min, max, step, show, set }: { label: string; value: number; min: number; max: number; step: number; show: (v: number) => string; set: (v: number) => void }) {
  return (
    <div className="cfg-stepper"><b>{label}</b>
      <div><button aria-label="Menos" disabled={value <= min} onClick={() => set(Math.max(min, value - step))}>−</button><output>{show(value)}</output><button aria-label="Más" disabled={value >= max} onClick={() => set(Math.min(max, value + step))}>+</button></div>
    </div>
  )
}
function Choice({ label, value, options, set }: { label: string; value: number; options: [number, string][]; set: (v: number) => void }) {
  return (
    <div className="cfg-choice"><b>{label}</b>
      <div>{options.map(([v, l]) => <button key={v} className={value === v ? 'on' : ''} onClick={() => set(v)}>{l}</button>)}</div>
    </div>
  )
}
function Order({ i, n, move }: { i: number; n: number; move: (d: number) => void }) {
  return <div className="cfg-order"><button aria-label="Subir" disabled={i === 0} onClick={() => move(-1)}><ArrowUp /></button><button aria-label="Bajar" disabled={i === n - 1} onClick={() => move(1)}><ArrowDown /></button></div>
}
function ImageCard({ title, hint, src, dim, busy, pick, clear, clearLabel, children }: { title: string; hint: string; src: string; dim?: number; busy: boolean; pick: (f: File | undefined) => void; clear: () => void; clearLabel: string; children?: ReactNode }) {
  return (
    <div className="cfg-card">
      <h2>{title}</h2><p className="cfg-hint">{hint}</p>
      <label className="cfg-img">
        {src ? <img src={src} alt="" style={dim !== undefined ? { filter: `brightness(${1 - dim / 100})` } : undefined} /> : <span><Upload />{busy ? 'Cargando…' : 'Tocá para elegir una imagen'}</span>}
        <input type="file" accept="image/*" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
      </label>
      {children}
      {src && <div className="cfg-actions">
        <label className="cfg-ghost cfg-file"><Upload /> Cambiar<input type="file" accept="image/*" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} /></label>
        <button className="cfg-ghost" onClick={clear}><Trash2 /> {clearLabel}</button>
      </div>}
    </div>
  )
}
