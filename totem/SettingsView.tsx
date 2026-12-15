import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ColorPop } from './ColorPop'
import { KeyboardButton } from './OnScreenKeyboard'
import { FullscreenButton } from '@/features/totem/FullscreenButton'
import { loadNet, noteStart } from './sync'
import { SecurityTab, enterFullscreen } from './SecurityTab'
import { NetTab, QrTab } from './NetTab'
import { AudioTrim } from './AudioTrim'
import { ArrowDown, Lock, ArrowUp, Check, ChevronLeft, ChevronRight, ClipboardList, Database, Image as ImageIcon, LayoutGrid, Layers, ListChecks, MapPin, Monitor, MonitorSmartphone, Palette, Tv, Type, Wifi, Play, Plus, RotateCcw, Trash2, Upload, Scissors, Search, Volume2, X } from 'lucide-react'
import { TOTEM_ICONS } from '@/features/totem/TotemScreen'
import { CALL_SOUNDS, playCallSound, recordedSoundUrl } from '@/features/totem/sounds'
import { placesOf, PRESET_BACKGROUNDS, resolveImage, allThemes, isBuiltInTheme, builtInTheme, defaultSettings, ID_TEXT_DEFAULTS, SHAPES, readable, themeWarnings, loadDevice, saveDevice, isNight, type Device, loadSettings, saveSettings, type Settings, type Theme } from './settings'

/** Colores que se pueden cambiar en un tema: [variable, nombre, color de fábrica, dónde se ve, grupo]. */
const COLOR_FIELDS: [string, string, string, string, string][] = [
  ['--t-bg', 'Fondo', '#070707', 'Detrás de todo, en todas las pantallas', 'Fondos y recuadros'],
  ['--t-panel', 'Tarjetas', '#121212', 'Botones de motivos, turnos de la lista, barra de arriba', 'Fondos y recuadros'],
  ['--t-panel-2', 'Recuadros internos', '#1a1a1a', 'Lo que va dentro de una tarjeta: filas de Recepción, opciones de Configuraciones', 'Fondos y recuadros'],
  ['--t-line', 'Bordes', '#2a2a2a', 'El contorno de botones y tarjetas, y las líneas que separan', 'Fondos y recuadros'],
  ['--t-ink', 'Texto', '#f5f3ee', 'Títulos y letras principales', 'Letras'],
  ['--t-mute', 'Texto suave', '#a29d93', 'Letras chicas: descripciones, horas, ayudas', 'Letras'],
  ['--t-neon', 'Color principal', '#fff459', 'Relleno del botón "Tocá para empezar" y de lo elegido', 'Colores de la marca'],
  ['--t-accent', 'Íconos y detalles', '', 'Íconos, código del turno y borde de lo elegido. Si no lo cambiás, sigue al color principal (más oscuro si hace falta para que se vea)', 'Colores de la marca'],
  ['--t-on-neon', 'Letras sobre el color principal', '#120e06', 'El texto que va encima del color principal', 'Colores de la marca'],
  ['--t-fire', 'Color secundario', '#e83000', 'Turno siguiente en la Pantalla de turnos, resplandor del logo', 'Colores de la marca'],
  ['--t-ok', 'Verde (todo bien)', '#3ddc84', 'Conectado, Atendido, Guardado', 'Avisos'],
  ['--t-bad', 'Rojo (problema)', '#ff6b5a', 'Errores, Se fue, Sin conexión', 'Avisos'],
]
const COLOR_GROUPS = [...new Set(COLOR_FIELDS.map((f) => f[4]))]
/** El selector de color solo acepta #rrggbb: se descarta la transparencia (#rrggbbaa). */
const hex6 = (c: string) => (/^#[0-9a-f]{8}$/i.test(c) ? c.slice(0, 7) : c)
/** Ejemplo chiquito de dónde se ve cada color, pintado con los colores que se están eligiendo. */
function ColorExample({ k, v }: { k: string; v: Record<string, string> }) {
  const card = { background: v['--t-panel'], border: `2px solid ${v['--t-line']}`, color: v['--t-ink'] }
  const ex: Record<string, ReactNode> = {
    '--t-bg': <span className="cx" style={{ background: v['--t-bg'], padding: 8 }}><span className="cx-card" style={card}>Motivo</span></span>,
    '--t-panel': <span className="cx cx-card" style={card}><b>Comprar un auto</b></span>,
    '--t-panel-2': <span className="cx cx-card" style={card}><span className="cx-in" style={{ background: v['--t-panel-2'], color: v['--t-ink'] }}>Box 1</span></span>,
    '--t-line': <span className="cx cx-card" style={{ ...card, borderWidth: 3 }}>Borde</span>,
    '--t-ink': <span className="cx cx-card" style={card}><b>Bienvenido!</b></span>,
    '--t-mute': <span className="cx cx-card" style={{ ...card, color: v['--t-mute'] }}>0 km o usado</span>,
    '--t-neon': <span className="cx cx-card" style={card}><span className="cx-in" style={{ background: v['--t-neon'], color: v['--t-on-neon'], fontWeight: 700 }}>✓ Elegido</span></span>,
    '--t-accent': <span className="cx cx-card" style={card}><b style={{ color: v['--t-accent'], fontSize: 20 }}>K001</b></span>,
    '--t-on-neon': <span className="cx cx-btn" style={{ background: v['--t-neon'], color: v['--t-on-neon'] }}>Tocá para empezar</span>,
    '--t-fire': <span className="cx cx-card" style={{ ...card, outline: `2px solid ${v['--t-fire']}`, outlineOffset: -2 }}><i className="cx-pos" style={{ background: v['--t-fire'] }}>1</i>Próximo</span>,
    '--t-ok': <span className="cx cx-card" style={{ ...card, color: v['--t-ok'] }}>✓ Atendido</span>,
    '--t-bad': <span className="cx cx-card" style={{ ...card, color: v['--t-bad'] }}>✕ Se fue</span>,
  }
  return <>{ex[k]}</>
}
function readFile(f: File) { return new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = bad; r.readAsDataURL(f) }) }
/** Achica la imagen para que entre en el navegador: WebP (más liviano con la misma calidad, y mantiene la transparencia del logo). */
async function shrinkUrl(url: string, max: number, fallback: 'image/png' | 'image/jpeg') {
  const img = new Image(); img.src = url; await img.decode()
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  const g = c.getContext('2d')!; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
  g.drawImage(img, 0, 0, c.width, c.height)
  const webp = c.toDataURL('image/webp', 0.9)
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL(fallback, 0.9)
}
const IMG_MAX = { logo: 800, background: 1600 } as const
async function shrinkImage(f: File, kind: 'logo' | 'background') { return shrinkUrl(await readFile(f), IMG_MAX[kind], kind === 'logo' ? 'image/png' : 'image/jpeg') }
/** Las imágenes que se subieron antes (más grandes): se pasan una vez al tamaño nuevo, solo si quedan más livianas. */
async function slimStored(s: Settings, up: (p: Partial<Settings>) => void) {
  const out = { ...s.images }; let changed = false
  for (const kind of ['logo'] as const) {
    const v = out[kind]
    if (!v.startsWith('data:image/') || v.startsWith('data:image/webp') || v.length < 150_000) continue
    try { const n = await shrinkUrl(v, IMG_MAX[kind], kind === 'logo' ? 'image/png' : 'image/jpeg'); if (n.length < v.length) { out[kind] = n; changed = true } } catch {}
  }
  if (changed) up({ images: out })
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
  // Si otro equipo cambió la configuración, se ve acá sin salir.
  useEffect(() => { const r = () => setS(loadSettings()); window.addEventListener('elvis-settings-remote', r); return () => window.removeEventListener('elvis-settings-remote', r) }, [])
  const audio = useRef<AudioContext | null>(null)
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(false), 1500); return () => clearTimeout(t) }, [saved])
  const up = (patch: Partial<Settings>) => {
    const n = { ...s, ...patch }
    if (!saveSettings(n)) { alert('No hay lugar en el navegador para guardar esto. Probá con una imagen o un sonido más liviano, o quitá alguno.'); saveSettings(s); return }
    setS(n); setSaved(true)
  }
  const [draft, setDraft] = useState<Theme | null>(null)
  /** Vista previa con luz alrededor: 0 sala oscura, 1 sala iluminada, 2 con sol (simulación). */
  const [pvLight, setPvLight] = useState(0)
  const [draftBase, setDraftBase] = useState<Record<string, string>>({})
  /** Abre el editor con los colores actuales del tema (los de fábrica se completan con los de Elvis noche). */
  const editTheme = (t: Theme) => {
    const vars = { ...Object.fromEntries(COLOR_FIELDS.filter(([, , d]) => d).map(([k, , d]) => [k, d])), ...t.vars }
    setDraftBase(vars); setDraft({ key: t.key, label: t.label, vars })
    setTimeout(() => document.querySelector('.cfg-theme-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }
  const [busy, setBusy] = useState('')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void slimStored(s, up) }, [])
  // Imágenes subidas antes de que existiera la lista de fondos propios: pasan a la lista (una sola vez).
  useEffect(() => {
    const images = { ...s.images }, list = [...(s.customBackgrounds ?? [])]; let changed = false
    for (const k of ['background', 'general', 'board', 'reception'] as const) {
      const v = images[k]
      if (!v || !v.startsWith('data:image/')) continue
      let b = list.find((x) => x.data === v)
      if (!b) { b = { key: uid('fondo'), label: `Fondo propio ${list.length + 1}`, data: v }; list.push(b) }
      images[k] = 'own:' + b.key; changed = true
    }
    if (changed) up({ images, customBackgrounds: list })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  async function addSound(f: File | undefined, place?: string) {
    if (!f) return
    if (f.size > 2_000_000) { alert('El sonido pesa más de 2 MB. Usá uno más corto (lo ideal: menos de 5 segundos).'); return }
    setBusy('sound')
    try {
      const data = await readFile(f)
      audio.current ??= new AudioContext()
      const buf = await audio.current.decodeAudioData(await f.arrayBuffer())
      const key = uid('propio')
      up({ customSounds: [...s.customSounds, { key, label: f.name.replace(/\.[^.]+$/, ''), data, seconds: Math.round(buf.duration * 10) / 10 }], ...(place ? { placeSounds: { ...s.placeSounds, [place]: key } } : { callSound: key }) })
    } catch { alert('No se pudo leer ese archivo de sonido. Probá con un MP3 o WAV.') }
    setBusy('')
  }
  async function setImage(kind: 'logo' | 'background' | 'general' | 'board' | 'reception', f: File | undefined) {
    if (!f) return
    setBusy(kind)
    try {
      const data = await shrinkImage(f, kind === 'logo' ? 'logo' : 'background')
      if (kind === 'logo') up({ images: { ...s.images, logo: data } })
      else {
        // Los fondos subidos quedan guardados en la lista (junto a los incluidos) y se pueden elegir en cualquier pantalla.
        const key = uid('fondo')
        up({ customBackgrounds: [...(s.customBackgrounds ?? []), { key, label: f.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Fondo propio', data }], images: { ...s.images, [kind]: 'own:' + key } })
      }
    } catch { alert('No se pudo leer esa imagen. Probá con una foto JPG, PNG o WEBP.') }
    setBusy('')
  }
  const ownBgs = s.customBackgrounds ?? []
  const removeBg = (key: string, label: string) => confirmThen(`¿Quitar el fondo "${label}"? Las pantallas que lo usan quedan sin imagen.`, 'Quitar', () => {
    const images = { ...s.images }
    for (const k of ['background', 'general', 'board', 'reception'] as const) if (images[k] === 'own:' + key) images[k] = ''
    up({ customBackgrounds: ownBgs.filter((b) => b.key !== key), images })
  })
  /** Fondos propios y el botón para subir uno, dentro de la misma grilla que los incluidos. */
  const ownTiles = (val: string, kind: 'background' | 'general' | 'board' | 'reception', pick: (v: string) => void) => <>
    {ownBgs.map((b) => {
      const on = val === 'own:' + b.key
      return <div key={b.key} className={`cfg-bg-own${on ? ' on' : ''}`}>
        <button className={on ? 'on' : ''} onClick={() => pick('own:' + b.key)}>
          <img src={b.data} alt="" /><b><span className="cfg-radio">{on && <Check />}</span>{b.label}</b>
        </button>
        <button className="cfg-bg-del" aria-label={`Quitar el fondo ${b.label}`} title="Quitar este fondo" onClick={() => removeBg(b.key, b.label)}><Trash2 /></button>
      </div>
    })}
    <label className="cfg-bg-add"><span><Upload />{busy === kind ? 'Cargando…' : 'Subir una imagen'}</span><b>Queda guardada en esta lista</b>
      <input type="file" accept="image/*" onChange={(e) => { void setImage(kind, e.target.files?.[0]); e.target.value = '' }} />
    </label>
  </>
  const sc = (k: keyof Settings['screens'], v: boolean) => up({ screens: { ...s.screens, [k]: v } })
  const L = s.layout
  const setButtons = (buttons: typeof L.buttons) => up({ layout: { ...L, buttons, groups: L.groups.map((g) => ({ ...g, buttons: g.buttons.filter((k) => buttons.some((b) => b.key === k)) })) } })
  const setGroups = (groups: typeof L.groups) => up({ layout: { ...L, groups } })
  const preview = (sound: string, boost = s.boost || 1) => {
    audio.current ??= new AudioContext()
    void audio.current.resume(); playCallSound(audio.current, sound, (s.volume / 100) * boost)
  }
  const allSounds = [...CALL_SOUNDS.filter((x) => x.value !== 'custom').map((x) => ({ key: x.value as string, label: x.label.replace(' (grabación real)', ''), real: x.label.includes('grabación real'), own: false })), ...s.customSounds.map((x) => ({ key: x.key, label: x.label, real: false, own: true }))]
  const soundGroups: [string, typeof allSounds][] = [['Autos (grabaciones reales)', allSounds.filter((x) => x.real)], ['Tonos', allSounds.filter((x) => !x.real && !x.own && !x.key.startsWith('broma-'))], ['Divertidos', allSounds.filter((x) => x.key.startsWith('broma-'))], ['Sonidos propios', allSounds.filter((x) => x.own)]]
  const loose = L.buttons.filter((b) => !L.groups.some((g) => g.buttons.includes(b.key)))
  const [q, setQ] = useState('')
  const [page, setPage] = useState<Page>(() => { try { const t = sessionStorage.getItem('off-page') as Page; return t && t in PAGE_KEYS ? t : '' } catch { return '' } })
  const [, tick] = useState(0)
  // Este equipo: luz del lugar, tipo de pantalla y tema de noche.
  const [dev, setDev] = useState<Device>(loadDevice)
  const upDev = (p: Partial<Device>) => { const d = { ...dev, ...p }; setDev(d); saveDevice(d) }
  const [testCard, setTestCard] = useState(false)
  const pad = (t: string) => t.slice(0, 5)
  const hourOf = (t: string) => Number(t.split(':')[0]) || 0
  const lightSummary = [{ normal: 'Luz normal', bright: 'Mucha luz', dim: 'Poca luz' }[dev.light], { auto: 'pantalla automática', tv: 'televisor', kiosk: 'tótem táctil', phone: 'celular o tablet' }[dev.screen], dev.night.on ? `tema de noche de ${pad(dev.night.from)} a ${pad(dev.night.to)}` : 'sin tema de noche'].join(' · ')
  const [ask, setAsk] = useState<{ text: string; yes: string; run: () => void } | null>(null)
  const [openBtn, setOpenBtn] = useState<string | null>(null)
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  useEffect(() => { try { sessionStorage.setItem('off-page', page) } catch {} }, [page])
  const confirmThen = (text: string, yes: string, run: () => void) => setAsk({ text, yes, run })
  const editBtn = (key: string, patch: Partial<typeof L.buttons[number]>) => setButtons(L.buttons.map((x) => (x.key === key ? { ...x, ...patch } : x)))
  const editGroup = (key: string, patch: Partial<typeof L.groups[number]>) => setGroups(L.groups.map((x) => (x.key === key ? { ...x, ...patch } : x)))

  const bgCard = (k: 'general' | 'board' | 'reception', title: string, hint: string) => {
    const dimKey = (k + 'Dim') as 'generalDim' | 'boardDim' | 'receptionDim'
    const val = s.images[k] || ''
    const dim = s.images[dimKey] ?? 60
    return <ImageCard title={title} hint={hint} src={resolveImage(val)} dim={dim} busy={busy === k} pick={(f) => void setImage(k, f)} clear={() => up({ images: { ...s.images, [k]: '' } })} clearLabel="Quitar imagen">
      <div className="cfg-bgs cfg-bgs-sm">
        {PRESET_BACKGROUNDS.map((b) => {
          const on = val === 'preset:' + b.key
          return <button key={b.key} className={on ? 'on' : ''} onClick={() => up({ images: { ...s.images, [k]: 'preset:' + b.key } })}>
            <img src={resolveImage('preset:' + b.key)} alt="" /><b><span className="cfg-radio">{on && <Check />}</span>{b.label}</b>
          </button>
        })}
        {ownTiles(val, k, (v) => up({ images: { ...s.images, [k]: v } }))}
      </div>
      {val && <Stepper label="Oscurecer" hint="Oscurece la foto para que los botones y las letras se lean mejor. 0% es la foto tal cual." value={dim} min={0} max={90} step={10} show={(v) => `${v}%`} set={(v) => up({ images: { ...s.images, [dimKey]: v } })} />}
    </ImageCard>
  }
  // Ajustes como en el celular: una lista principal y cada opción abre su página ("‹ Volver" para subir un nivel).
  const PAGES: Record<Page, { title: string; parent: Page }> = {
    '': { title: 'Configuraciones', parent: '' },
    totem: { title: 'Tótem', parent: '' }, 'totem/steps': { title: 'Registro de clientes', parent: 'totem' }, 'totem/reasons': { title: 'Motivos de visita', parent: 'totem' }, 'totem/texts': { title: 'Mensajes', parent: 'totem' }, 'totem/bg': { title: 'Fondo de pantalla', parent: 'totem' },
    board: { title: 'Pantalla de turnos', parent: '' }, 'board/bg': { title: 'Fondo de pantalla', parent: 'board' },
    reception: { title: 'Recepción', parent: '' }, 'reception/bg': { title: 'Fondo de pantalla', parent: 'reception' },
    sound: { title: 'Sonido', parent: '' }, 'sound/places': { title: 'Sonidos personalizados', parent: 'sound' }, 'sound/edit': { title: 'Editar y recortar audio', parent: 'sound' },
    look: { title: 'Apariencia', parent: '' }, device: { title: 'Este equipo', parent: '' }, 'device/light': { title: 'Luz y pantalla', parent: 'device' }, net: { title: 'Conexión', parent: '' }, 'net/qr': { title: 'Conectarse por QR', parent: 'net' },
    security: { title: 'Seguridad', parent: '' }, data: { title: 'Copia de seguridad', parent: '' },
  }
  const idLabel = (k: string) => s.idTexts?.[k]?.label?.trim() || ID_TEXT_DEFAULTS[k].label
  const setIdText = (k: string, v: { label?: string; hint?: string }) => up({ idTexts: { ...s.idTexts, [k]: { ...s.idTexts?.[k], ...v } } })
  // Texto del botón y descripción de cada forma de registrarse. Vacío: vuelve al de fábrica.
  const idText = (k: string) => <>
    <label className="cfg-field"><span>Texto del botón<small>Vacío: "{ID_TEXT_DEFAULTS[k].label}"</small></span><input value={s.idTexts?.[k]?.label ?? ''} placeholder={ID_TEXT_DEFAULTS[k].label} onChange={(e) => setIdText(k, { label: e.target.value })} /></label>
    <label className="cfg-field"><span>Descripción<small>La línea chica debajo del botón. Borrala toda para que no aparezca.</small></span><input value={s.idTexts?.[k]?.hint ?? ID_TEXT_DEFAULTS[k].hint} onChange={(e) => setIdText(k, { hint: e.target.value })} /></label>
  </>
  // Buscador: cada ajuste con palabras con las que alguien lo buscaría y la página donde está.
  const FIND: [string, string, Page][] = [
    ['Tipo de registro: rápido o completo', 'registro rapido completo pasos', 'totem/steps'],
    ['¿Cómo te identificás? (DNI, celular, nombre)', 'identificar dni celular telefono nombre documento sin datos anonimo', 'totem/steps'],
    ['Texto y descripción de "Con mi DNI", "Con mi celular" y "Con mi nombre"', 'texto boton descripcion dni celular nombre cambiar', 'totem/steps'],
    ['Después del DNI pedir el celular (y al revés)', 'dni celular despues segundo numero whatsapp', 'totem/steps'],
    ['Botón "Prefiero no decirlo"', 'prefiero no decirlo saltar omitir obligatorio opcional', 'totem/steps'],
    ['¿Cómo te llamás? y apellido', 'nombre apellido llamar', 'totem/steps'],
    ['¿Qué auto traés?', 'auto vehiculo patente modelo', 'totem/steps'],
    ['Motivos de visita: botones y grupos', 'motivos botones grupos comprar vender financiacion iconos orden', 'totem/reasons'],
    ['Mensajes: bienvenida y mensaje final', 'mensaje bienvenida titulo subtitulo gracias final texto', 'totem/texts'],
    ['Volver al inicio si nadie toca la pantalla', 'tiempo inactividad volver inicio segundos', 'totem'],
    ['Fondo de pantalla del tótem', 'fondo foto imagen fachada bienvenida oscurecer subir propia personalizada cargar', 'totem/bg'],
    ['Pantalla de turnos: nombre del cliente', 'pantalla turnos televisor nombre apellido inicial', 'board'],
    ['Fondo de la Pantalla de turnos', 'fondo foto imagen televisor', 'board/bg'],
    ['Recepción: lugares de atención', 'recepcion lugares box oficina asesor llamar', 'reception'],
    ['Fondo de Recepción', 'fondo foto imagen recepcion', 'reception/bg'],
    ['Sonido y volumen', 'sonido volumen llamada repetir timbre amplificar fuerte', 'sound'],
    ['Editar y recortar audio', 'recortar cortar editar audio inicio final sonido acortar', 'sound/edit'],
    ['Sonidos personalizados por lugar', 'sonido lugar grabar subir propio', 'sound/places'],
    ['Tema de colores', 'tema colores apariencia oscuro claro editar crear', 'look'],
    ['Forma de los botones', 'forma botones redondeados cuadrados bordes', 'look'],
    ['Mostrar el logo en la bienvenida', 'logo bienvenida inicio ocultar mostrar habilitar deshabilitar sacar', 'totem/bg'],
    ['Logo y contraste del texto', 'logo sombra contorno contraste letras', 'look'],
    ['Qué muestra este equipo', 'equipo tótem pantalla turnos recepcion inicio muestra', 'device'],
    ['Pantalla completa', 'pantalla completa fullscreen', 'device'],
    ['Teclado en pantalla', 'teclado fisico tactil', 'device'],
    ['Ocultar el botón del menú', 'ocultar menu boton tres rayas', 'device'],
    ['Luz del lugar y tipo de pantalla', 'luz sol iluminacion brillo televisor tablet celular', 'device/light'],
    ['Tema de noche', 'noche horario tema oscuro hora', 'device/light'],
    ['Pantalla de prueba', 'prueba grises calibrar', 'device/light'],
    ['Conexión entre equipos', 'wifi red conexion internet central pc conectar equipos grupo', 'net'],
    ['Conectarse por QR', 'qr codigo camara celular escanear sumar equipo nuevo', 'net/qr'],
    ['Contraseña y código del celular', 'contraseña clave seguridad bloquear codigo autenticador', 'security'],
    ['Bloquear el menú', 'bloquear menu contraseña ocultar', 'security'],
    ['Copia de seguridad', 'copia guardar cargar backup exportar clientes excel restablecer borrar', 'data'],
  ]
  const fold = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const found = q.trim() ? (() => { const words = fold(q).split(/\s+/).filter(Boolean); return FIND.filter(([t, k, p]) => { const hay = fold(`${t} ${k} ${PAGES[p].title}`); return words.every((w) => hay.includes(w)) }) })() : []
  const go = (p: Page) => { setPage(p); document.querySelector('.cfg-body')?.scrollTo(0, 0) }
  const net0 = loadNet()
  const regLabel = s.registration === 'full' ? 'Registro completo' : 'Registro rápido'
  const bgName = (v?: string) => (v ? (PRESET_BACKGROUNDS.find((b) => 'preset:' + b.key === v)?.label ?? (s.customBackgrounds ?? []).find((b) => 'own:' + b.key === v)?.label ?? 'Imagen propia') : 'Sin imagen')
  const themeName = allThemes(s).find((t) => t.key === s.theme)?.label ?? ''
  const START: [string, string, string][] = [['totem', 'Tótem', 'La pantalla táctil de la entrada, donde el cliente saca su turno'], ['pantalla', 'Pantalla de turnos', 'El televisor de la sala de espera que muestra a quién llaman'], ['recepcion', 'Recepción', 'La pantalla del personal, para ver la lista y llamar a cada cliente']]
  const start = loadStart()

  return (
    <div className="cfg">
      <header className="cfg-head">
        {page ? <button className="cfg-back" aria-label={`Volver a ${PAGES[PAGES[page].parent].title}`} title={`Volver a ${PAGES[PAGES[page].parent].title}`} onClick={() => go(PAGES[page].parent)}><ChevronLeft /></button> : null}
        <h1>{PAGES[page].title}</h1>
        <span className={`cfg-saved${saved ? ' on' : ''}`}><Check /> Guardado</span>
      </header>

      <main className="cfg-body">
        {page === '' && <>
          <label className="cfg-search"><Search /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar un ajuste (ej.: sonido, nombre, fondo)" aria-label="Buscar un ajuste" />{q && <button aria-label="Borrar búsqueda" onClick={() => setQ('')}><X /></button>}</label>
          {q.trim() ? <>
            {found.length ? <div className="cfg-list">
              {found.map(([t, , p]) => <Row key={t} icon={<Search />} title={t} sub={p.includes('/') ? `${PAGES[PAGES[p].parent].title} › ${PAGES[p].title}` : PAGES[p].title} onClick={() => { setQ(''); go(p) }} />)}
            </div> : <p className="cfg-hint">No encontramos "{q}". Probá con otra palabra, por ejemplo "fondo", "nombre" o "volumen".</p>}
          </> : <>
          <div className="cfg-device">
            <MonitorSmartphone />
            <span><small>Este equipo muestra</small><b>{START.find(([k]) => k === start)?.[1] ?? 'Tótem'}</b></span>
            <button onClick={() => go('device')}>Cambiar</button>
          </div>
          <h3 className="cfg-group">Pantallas</h3>
          <div className="cfg-list">
            <Row icon={<Monitor />} title="Tótem" sub={`${regLabel} · motivos · mensajes`} onClick={() => go('totem')} />
            <Row icon={<Tv />} title="Pantalla de turnos" sub="Nombre del cliente · fondo" onClick={() => go('board')} />
            <Row icon={<ClipboardList />} title="Recepción" sub="Lugares · sonidos · fondo" onClick={() => go('reception')} />
          </div>
          <h3 className="cfg-group">General</h3>
          <div className="cfg-list">
            <Row icon={<Volume2 />} title="Sonido" sub={s.sound ? `Activado · volumen ${s.volume}%` : 'Desactivado'} onClick={() => go('sound')} />
            <Row icon={<Palette />} title="Apariencia" sub={`Tema: ${themeName} · botones ${(SHAPES.find((x) => x.key === (s.shape ?? 'actual')) ?? SHAPES[0]).label.toLowerCase()} · logo`} onClick={() => go('look')} />
            <Row icon={<MonitorSmartphone />} title="Este equipo" sub="Qué muestra · pantalla completa · teclado · botón del menú" onClick={() => go('device')} />
            <Row icon={<Wifi />} title="Conexión" sub={net0.mode === 'solo' ? 'Solo este equipo · conectarse por QR' : `Conectado con los demás equipos como "${net0.name}"`} onClick={() => go('net')} />
          </div>
          <h3 className="cfg-group">Sistema</h3>
          <div className="cfg-list">
            <Row icon={<Lock />} title="Seguridad" sub={s.security.lock && s.security.hash ? 'Con contraseña' : 'Sin contraseña'} onClick={() => go('security')} />
            <Row icon={<Database />} title="Copia de seguridad" sub="Guardar y cargar copia · exportar clientes · restablecer" onClick={() => go('data')} />
          </div>
        </>}
        </>}

        {page === 'totem' && <>
          <p className="cfg-hint">La pantalla táctil de la entrada, donde las personas avisan que llegaron.</p>
          <div className="cfg-list">
            <Row icon={<ListChecks />} title="Registro de clientes" sub={regLabel} onClick={() => go('totem/steps')} />
            <Row icon={<LayoutGrid />} title="Motivos de visita" sub={`${L.buttons.length} botones · ${s.reasonsMode === 'groups' ? 'por grupos' : 'todos juntos'}`} onClick={() => go('totem/reasons')} />
            <Row icon={<Type />} title="Mensajes" sub={s.welcomeTitle || 'Bienvenida y mensaje final'} onClick={() => go('totem/texts')} />
            <Row icon={<ImageIcon />} title="Fondo de pantalla" sub={`Bienvenida: ${bgName(s.images.background)} · resto: ${bgName(s.images.general)}`} onClick={() => go('totem/bg')} />
          </div>
          <Choice label="Volver al inicio si nadie toca la pantalla" hint="Si una persona deja el registro a medias, después de este tiempo sin tocar nada el tótem borra lo que escribió y vuelve a la bienvenida para el siguiente cliente." value={s.idleSeconds} options={[[15, '15 s'], [30, '30 s'], [45, '45 s'], [60, '1 min'], [120, '2 min'], [300, '5 min']]} set={(v) => up({ idleSeconds: v })} />
        </>}
        {page === 'totem/steps' && <>
          <h2>Tipo de registro</h2>
          <div className="cfg-grid reg-modes">
            {([['quick', 'Rápida', 'Los pasos que elijas abajo. Lo más ágil para el cliente.'], ['full', 'Completa', 'Pide todos los datos: DNI, celular, nombre y apellido, motivo y auto.']] as const).map(([k, label, hint]) => (
              <button key={k} className={`cfg-pick${(s.registration ?? 'quick') === k ? ' on' : ''}`} onClick={() => up({ registration: k })}>
                <span className="cfg-pick-main"><span className="cfg-radio">{(s.registration ?? 'quick') === k && <Check />}</span><span>{label}<small>{hint}</small></span></span>
              </button>
            ))}
          </div>
          <h2>Pasos del registro</h2>
          {s.registration === 'full' ? <>
            <p className="cfg-hint">Registro completo: la persona pasa por todos estos pasos. Para elegir cuáles, cambiá a "Rápida".</p>
            <div className="cfg-flow">
              <Fixed n="✓" label="Bienvenida" hint="La primera pantalla: el cliente toca para empezar" />
              <Fixed n="✓" label="DNI" hint="Obligatorio" />
              <Fixed n="✓" label="Celular" hint="Obligatorio" />
              <Fixed n="✓" label="Nombre" hint="Obligatorio" />
              <Fixed n="✓" label="Apellido" hint="Obligatorio" />
              <Fixed n="✓" label="Motivo de la visita" hint={s.reasonsMode === 'groups' ? 'Por grupos · se arma en Motivos' : 'Todos los botones juntos · se arma en Motivos'} />
              <Fixed n="✓" label="¿Con qué auto venís?" hint={'Se puede contestar "No traigo auto"'} />
              <Fixed n="✓" label="Gracias y código de turno" hint="Le muestra su código (por ejemplo K001) para que lo vea en la Pantalla de turnos" />
            </div>
          </> : <>
          <p className="cfg-hint">La persona los recorre de arriba hacia abajo. Los apagados se saltean.</p>
          <div className="cfg-flow">
            <Fixed n="✓" label="Bienvenida" hint="La primera pantalla: el cliente toca para empezar" />
            <Toggle label="¿Cómo te identificás?" hint="DNI, celular o nombre" on={s.screens.identify} set={(v) => sc('identify', v)} />
            {s.screens.identify && <div className="cfg-indent">
              <Toggle small label="Con DNI" hint="Escribe su número de documento" on={s.screens.dni} set={(v) => sc('dni', v)} />
              {s.screens.dni && <div className="cfg-indent">
                {idText('dni')}
                <Toggle small label="Después, pedir el celular" hint={s.screens.dniThenPhone ? 'Al terminar el DNI aparece la pantalla para escribir el celular' : 'Solo pide el DNI'} on={!!s.screens.dniThenPhone} set={(v) => sc('dniThenPhone', v)} />
                {s.screens.dniThenPhone && <Toggle small label='Botón "Prefiero no decirlo"' hint={s.screens.dniThenPhoneSkip !== false ? 'El cliente puede saltear el celular y seguir' : 'El celular es obligatorio: sin escribirlo no puede seguir'} on={s.screens.dniThenPhoneSkip !== false} set={(v) => sc('dniThenPhoneSkip', v)} />}
              </div>}
              <Toggle small label="Con celular" hint="Escribe su número de celular" on={s.screens.phone} set={(v) => sc('phone', v)} />
              {s.screens.phone && <div className="cfg-indent">
                {idText('phone')}
                <Toggle small label="Después, pedir el DNI" hint={s.screens.phoneThenDni ? 'Al terminar el celular aparece la pantalla para escribir el DNI' : 'Solo pide el celular'} on={!!s.screens.phoneThenDni} set={(v) => sc('phoneThenDni', v)} />
                {s.screens.phoneThenDni && <Toggle small label='Botón "Prefiero no decirlo"' hint={s.screens.phoneThenDniSkip !== false ? 'El cliente puede saltear el DNI y seguir' : 'El DNI es obligatorio: sin escribirlo no puede seguir'} on={s.screens.phoneThenDniSkip !== false} set={(v) => sc('phoneThenDniSkip', v)} />}
              </div>}
              <Toggle small label="Con nombre" hint="Sin DNI ni celular: escribe solo su nombre y lo llamamos así" on={s.screens.anonymous !== false} set={(v) => sc('anonymous', v)} />
              {s.screens.anonymous !== false && <div className="cfg-indent">{idText('anonymous')}</div>}
            </div>}
            <Toggle label="¿Cómo te llamás?" hint="Escribe su nombre; sirve para llamarlo por su nombre en la Pantalla de turnos" on={s.screens.name} set={(v) => sc('name', v)} />
            {!s.screens.name && s.screens.identify && s.screens.anonymous !== false && <p className="cfg-hint">Quien elige "{idLabel('anonymous')}" igual pasa por este paso.</p>}
            {(s.screens.name || (s.screens.identify && s.screens.anonymous !== false)) && <div className="cfg-indent">
              <Toggle small label='Botón "Prefiero no decirlo"' hint={s.screens.nameSkip !== false ? 'El cliente puede seguir sin escribir su nombre' : 'El nombre es obligatorio: sin escribirlo no puede seguir'} on={s.screens.nameSkip !== false} set={(v) => sc('nameSkip', v)} />
              {s.screens.name && <Toggle small label="¿Cuál es tu apellido?" hint="Paso aparte, después del nombre" on={!!s.screens.surname} set={(v) => sc('surname', v)} />}
              {s.screens.name && s.screens.surname && <div className="cfg-indent">
                <Toggle small label='Botón "Prefiero no decirlo"' hint={s.screens.surnameSkip !== false ? 'El cliente puede seguir sin escribir su apellido' : 'El apellido es obligatorio: sin escribirlo no puede seguir'} on={s.screens.surnameSkip !== false} set={(v) => sc('surnameSkip', v)} />
              </div>}
            </div>}
            <Fixed n="✓" label="Motivo de la visita" hint={s.reasonsMode === 'groups' ? 'Por grupos · se arma en Motivos' : 'Todos los botones juntos · se arma en Motivos'} />
            <Toggle label="¿Qué auto traés?" hint="Solo en los botones que lo piden" on={s.screens.vehicle} set={(v) => sc('vehicle', v)} />
            <Fixed n="✓" label="Gracias y código de turno" hint="Le muestra su código (por ejemplo K001) para que lo vea en la Pantalla de turnos" />
          </div>
          </>}
        </>}
        {page === 'totem/reasons' && <>
          <h2>Cómo se muestran</h2>
            <div className="cfg-modes">
              
              <div>
                <button className={s.reasonsMode === 'all' ? 'on' : ''} onClick={() => up({ reasonsMode: 'all' })}>
                  <span className="cfg-mode-pic all">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</span>
                  <span><b>Todos juntos</b><small>Versión clásica: todos los botones en una sola pantalla</small></span>
                </button>
                <button className={s.reasonsMode === 'groups' ? 'on' : ''} onClick={() => up({ reasonsMode: 'groups' })}>
                  <span className="cfg-mode-pic groups">{Array.from({ length: 4 }, (_, i) => <i key={i} />)}</span>
                  <span><b>Por grupos</b><small>Primero el grupo, después el botón</small></span>
                </button>
              </div>
            </div>
          <h2>Botones</h2>
          <p className="cfg-hint">Los motivos de visita que la persona puede tocar. Tocá uno para cambiar texto, ícono o quitarlo.</p>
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
                  <label className="cfg-field"><span>Texto del botón<small>Lo que dice el botón grande en el tótem, por ejemplo "Comprar un auto"</small></span><input value={b.label} onChange={(e) => editBtn(b.key, { label: e.target.value })} /></label>
                  <label className="cfg-field"><span>Descripción<small>La línea chica debajo del texto, por ejemplo "0 km o usado"</small></span><input value={b.hint} onChange={(e) => editBtn(b.key, { hint: e.target.value })} /></label>
                  <Toggle small label="Preguntar qué auto trae" hint="Al tocar este botón, el tótem pregunta marca y modelo del auto (por ejemplo, para el taller)" on={b.asksVehicle} set={(v) => editBtn(b.key, { asksVehicle: v })} />
                  <h3>Ícono</h3><IconPick value={b.icon} onChange={(v) => editBtn(b.key, { icon: v })} />
                  <button className="cfg-danger" onClick={() => confirmThen(`¿Quitar el botón "${b.label}"?`, 'Quitar botón', () => setButtons(L.buttons.filter((x) => x.key !== b.key)))}><Trash2 /> Quitar botón</button>
                </div>}
              </div>
            )
          })}
          <button className="cfg-big-add" onClick={() => { const key = uid('b'); setButtons([...L.buttons, { key, label: 'Nuevo botón', hint: '', icon: 'consulta', asksVehicle: false }]); setOpenBtn(key) }}><Plus /> Añadir botón</button>
          {s.reasonsMode === 'groups' && <>
          <h2>Grupos</h2>
          <p className="cfg-hint">Ejemplo: un grupo "Asesor comercial" con todo lo de compra y venta. Un grupo con un solo botón pasa directo.</p>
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
                  <label className="cfg-field"><span>Nombre<small>Lo que dice el botón del grupo, por ejemplo "Asesor comercial"</small></span><input value={g.label} onChange={(e) => editGroup(g.key, { label: e.target.value })} /></label>
                  <label className="cfg-field"><span>Descripción<small>La línea chica debajo del nombre del grupo</small></span><input value={g.hint} onChange={(e) => editGroup(g.key, { hint: e.target.value })} /></label>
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
        </>}
        {page === 'totem/texts' && <>
          <label className="cfg-field"><span>Título de bienvenida<small>El texto grande de la primera pantalla, por ejemplo "Bienvenido!"</small></span><input value={s.welcomeTitle} onChange={(e) => up({ welcomeTitle: e.target.value })} /></label>
          <label className="cfg-field"><span>Subtítulo de bienvenida<small>Una línea más chica debajo del título. Si lo dejás vacío no aparece.</small></span><input value={s.welcomeSubtitle} onChange={(e) => up({ welcomeSubtitle: e.target.value })} /></label>
          <label className="cfg-field"><span>Mensaje final<small>Lo que lee el cliente al terminar, junto a su código de turno</small></span><input value={s.thankYouMessage} onChange={(e) => up({ thankYouMessage: e.target.value })} /></label>
        </>}
        {page === 'totem/bg' && <>
          <h2>Bienvenida</h2>
          <Toggle label="Mostrar el logo en la bienvenida" hint={s.contrast.welcomeLogo ? 'El logo aparece en la pantalla de inicio, arriba del título' : 'Apagado: en la pantalla de inicio se ve solo el fondo y el título. El logo sigue en la barra de arriba y en la Pantalla de turnos.'} on={s.contrast.welcomeLogo} set={(v) => up({ contrast: { ...s.contrast, welcomeLogo: v } })} />
          <p className="cfg-hint">Es el mismo ajuste que está en Apariencia › Logo y legibilidad.</p>
          <h3>Fondos</h3>
          <p className="cfg-hint">Elegí uno de la lista o tocá "Subir una imagen" (al final) para agregar una foto tuya: queda guardada en la lista para volver a elegirla, también en los demás pasos, la Pantalla de turnos y Recepción. Las fotos incluidas ya muestran el cartel de Elvis, así que al elegir una se apaga el logo de la bienvenida (lo podés volver a prender arriba, en "Mostrar el logo en la bienvenida"). El fondo va solo en la pantalla de inicio.</p>
          <div className="cfg-bgs">
            <button className={!s.images.background ? 'on' : ''} onClick={() => up({ images: { ...s.images, background: '' }, contrast: { ...s.contrast, welcomeLogo: true } })}>
              <span className="cfg-bg-none">Sin imagen</span><b><span className="cfg-radio">{!s.images.background && <Check />}</span>Solo el color del tema</b>
            </button>
            {PRESET_BACKGROUNDS.map((b) => {
              const on = s.images.background === 'preset:' + b.key
              return <button key={b.key} className={on ? 'on' : ''} onClick={() => up({ images: { ...s.images, background: 'preset:' + b.key }, contrast: { ...s.contrast, welcomeLogo: false } })}>
                <img src={resolveImage('preset:' + b.key)} alt="" /><b><span className="cfg-radio">{on && <Check />}</span>{b.label}</b>
              </button>
            })}
            {ownTiles(s.images.background, 'background', (v) => up({ images: { ...s.images, background: v } }))}
          </div>
          <div className="cfg-two">
          <ImageCard title="Fondo de la bienvenida" hint="Una foto de la agencia o de un auto detrás de la pantalla de inicio."
            src={resolveImage(s.images.background)} dim={s.images.backgroundDim} busy={busy === 'background'} pick={(f) => void setImage('background', f)} clear={() => up({ images: { ...s.images, background: '' } })} clearLabel="Quitar imagen">
            {s.images.background && <div className="cfg-grid reg-modes">
              {([['cover', 'Llenar la pantalla', 'Ocupa todo, sin bordes. Puede recortar los costados o arriba y abajo.'], ['contain', 'Imagen entera', 'Se ve completa; lo que sobra se rellena con la misma imagen desenfocada.']] as const).map(([k, label, hint]) => (
                <button key={k} className={`cfg-pick${(s.images.fit ?? 'cover') === k ? ' on' : ''}`} onClick={() => up({ images: { ...s.images, fit: k } })}>
                  <span className="cfg-pick-main"><span className="cfg-radio">{(s.images.fit ?? 'cover') === k && <Check />}</span><span>{label}<small>{hint}</small></span></span>
                </button>
              ))}
            </div>}
            {s.images.background && <Stepper label="Oscurecer" hint="Oscurece la foto para que los botones y las letras se lean mejor. 0% es la foto tal cual." value={s.images.backgroundDim} min={0} max={90} step={10} show={(v) => `${v}%`} set={(v) => up({ images: { ...s.images, backgroundDim: v } })} />}
          </ImageCard>
          {bgCard('general', 'Fondo de los demás pasos', 'Los pasos del tótem y el final (y la Pantalla de turnos, si no le ponés uno propio).')}
          </div>
        </>}

        {page === 'board' && <>
          <p className="cfg-hint">El televisor de la sala de espera, que muestra a quién se llama.</p>
          <h2>Nombre del cliente</h2>
          <Toggle label="Mostrar el nombre de la persona" hint="Debajo del código, cuando la llaman y en la lista" on={!!s.boardName?.show} set={(v) => up({ boardName: { surname: 'initial', ...s.boardName, show: v } })} />
          {s.boardName?.show && <div className="cfg-indent">
            <Choice label="Apellido" hint="Si la persona lo puso en el tótem" value={['hide', 'initial', 'full'].indexOf(s.boardName.surname)} options={[[0, 'Ocultar (Juan)'], [1, 'Inicial (Juan P.)'], [2, 'Completo (Juan Pérez)']]} set={(v) => up({ boardName: { ...s.boardName!, surname: (['hide', 'initial', 'full'] as const)[v] } })} />
          </div>}
          <div className="cfg-list">
            <Row icon={<Volume2 />} title="Sonido de llamada" sub={s.sound ? 'Activado' : 'Desactivado'} onClick={() => go('sound')} />
            <Row icon={<ImageIcon />} title="Fondo de pantalla" sub={s.images.board ? bgName(s.images.board) : `Igual que el tótem (${bgName(s.images.general)})`} onClick={() => go('board/bg')} />
          </div>
        </>}
        {page === 'board/bg' && <div className="cfg-two">{bgCard('board', 'Fondo de la Pantalla de turnos', 'Vacío, usa el fondo de los pasos del tótem.')}</div>}

        {page === 'reception' && <>
          <p className="cfg-hint">La pantalla del personal, desde donde se llama a cada persona.</p>
          <h2>Lugares de atención</h2>
          <p className="cfg-hint">Ahora: {placesOf(s).join(', ')}. Se agregan, quitan o renombran en Recepción, con el lápiz al lado de "Llamar a".</p>
          <a className="cfg-ghost cfg-link" href="#recepcion"><ClipboardList /> Abrir Recepción</a>
          <div className="cfg-list">
            <Row icon={<Volume2 />} title="Sonidos personalizados" sub={Object.keys(s.placeSounds ?? {}).length ? `${Object.keys(s.placeSounds ?? {}).length} lugares con sonido propio` : 'Un sonido distinto para cada lugar'} onClick={() => go('sound/places')} />
            <Row icon={<ImageIcon />} title="Fondo de pantalla" sub={bgName(s.images.reception)} onClick={() => go('reception/bg')} />
          </div>
        </>}
        {page === 'reception/bg' && <div className="cfg-two">{bgCard('reception', 'Fondo de Recepción', 'Solo para la pantalla de Recepción.')}</div>}

        {page === 'sound' && <>
          <Toggle label="Sonido en la Pantalla de turnos" hint="Suena cada vez que se llama un turno" on={s.sound} set={(v) => up({ sound: v })} />
          <div className={s.sound ? '' : 'cfg-dim'}>
            <h2>Sonido de llamada</h2>
            <p className="cfg-hint">Tocá ▶ para escucharlo antes de elegirlo.</p>
            {soundGroups.map(([title, list]) => list.length > 0 && <div key={title}>
              <h3>{title}</h3>
              <div className="cfg-grid">
                {list.map((x) => (
                  <div key={x.key} className={`cfg-pick${s.callSound === x.key ? ' on' : ''}`}>
                    <button className="cfg-pick-main" onClick={() => up({ callSound: x.key })}>
                      <span className="cfg-radio">{s.callSound === x.key && <Check />}</span>
                      <span>{x.label}</span>
                    </button>
                    {x.key !== 'none' && <button className="cfg-icon-btn" aria-label="Probar" onClick={() => preview(x.key)}><Play /></button>}
                    {x.own && <button className="cfg-icon-btn" aria-label="Quitar" onClick={() => confirmThen(`¿Quitar el sonido "${x.label}"?`, 'Quitar', () => up({ customSounds: s.customSounds.filter((c) => c.key !== x.key), callSound: s.callSound === x.key ? 'chime' : s.callSound }))}><Trash2 /></button>}
                  </div>
                ))}
              </div>
            </div>)}
            <label className="cfg-pick cfg-add cfg-add-wide"><Upload /><span>{busy === 'sound' ? 'Cargando…' : 'Subir un sonido propio'}<small>MP3 o WAV, hasta 2 MB</small></span>
              <input type="file" accept="audio/*" onChange={(e) => { void addSound(e.target.files?.[0]); e.target.value = '' }} />
            </label>
            <h2>Volumen</h2>
            <Stepper label="Volumen" hint="Qué tan fuerte suena la Pantalla de turnos cuando llaman a alguien. 100% es el máximo del equipo." value={s.volume} min={10} max={100} step={10} show={(v) => `${v}%`} set={(v) => up({ volume: v })} />
            <Choice label="Amplificar" hint={(s.boost || 1) > 1 ? `Suena más fuerte que el máximo del equipo, sin que el sonido se rompa.${s.volume < 100 ? ` El volumen de arriba está en ${s.volume}%: subilo a 100% para que suene lo más fuerte posible.` : ''} La voz que dice el turno no se amplifica.` : 'Para salones grandes o con ruido: hace sonar el llamado más fuerte que el máximo del equipo.'} value={s.boost || 1} options={[[1, 'Normal'], [1.5, '×1,5'], [2, '×2'], [3, '×3']]} set={(v) => { up({ boost: v }); if (s.sound) preview(s.callSound, v) }} />
            <Choice label="Repetir el llamado" hint={s.repeat > 1 ? `Cada vez que tocan "Llamar" en Recepción, la Pantalla de turnos toca el sonido y dice el turno ("K001, Box 1") ${s.repeat} veces: espera a que termine todo el audio, hace una pausa de 2 segundos y lo repite. Con un audio de 4 segundos, todo dura unos ${s.repeat === 2 ? 10 : 16} segundos. Después no vuelve a llamar sola; para llamar de nuevo, se toca "Llamar" otra vez.` : 'Cada vez que tocan "Llamar" en Recepción, la Pantalla de turnos toca el sonido y dice el turno ("K001, Box 1") una sola vez. Con 2 o 3 veces lo repite: espera a que termine el audio, hace una pausa de 2 segundos y lo vuelve a decir. Nunca vuelve a llamar sola más tarde.'} value={s.repeat} options={[[1, '1 vez'], [2, '2 veces'], [3, '3 veces']]} set={(v) => up({ repeat: v })} />
          </div>
          <div className="cfg-list">
            <Row icon={<Scissors />} title="Editar y recortar audio" sub="Cortar el inicio y el final de un sonido grabado" onClick={() => go('sound/edit')} />
            <Row icon={<MapPin />} title="Sonidos personalizados" sub={Object.keys(s.placeSounds ?? {}).length ? `${Object.keys(s.placeSounds ?? {}).length} lugares con sonido propio` : 'Un sonido distinto para cada lugar'} onClick={() => go('sound/places')} />
          </div>
        </>}
        {page === 'sound/edit' && <AudioTrim sounds={allSounds.filter((x) => x.key !== 'none' && !!recordedSoundUrl(x.key)).map(({ key, label, own }) => ({ key, label, own }))} volume={s.volume / 100}
          onSave={(label, data, seconds, replace) => {
            if (replace) up({ customSounds: s.customSounds.map((c) => (c.key === replace ? { ...c, label, data, seconds } : c)) })
            else { const key = uid('propio'); up({ customSounds: [...s.customSounds, { key, label, data, seconds }], callSound: key }) }
          }} />}
        {page === 'sound/places' && <>
            <p className="cfg-hint">Cada lugar de Recepción puede tener su propio sonido: así la gente reconoce a dónde la llaman. Si no elegís, usa el sonido de arriba.</p>
            <div className="cfg-places-snd">
              {placesOf(s).map((pl) => {
                const cur = s.placeSounds?.[pl] ?? ''
                return (
                  <div key={pl} className="cfg-place-snd">
                    <b>{pl}</b>
                    <select aria-label={`Sonido de ${pl}`} value={cur} onChange={(e) => { const ps = { ...s.placeSounds }; if (e.target.value) ps[pl] = e.target.value; else delete ps[pl]; up({ placeSounds: ps }); if (e.target.value) preview(e.target.value) }}>
                      <option value="">Igual que el general</option>
                      {soundGroups.map(([title, list]) => list.length > 0 && <optgroup key={title} label={title}>{list.filter((x) => x.key !== 'none').map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</optgroup>)}
                    </select>
                    <button className="cfg-icon-btn" aria-label={`Probar el sonido de ${pl}`} onClick={() => preview(cur || s.callSound)}><Play /></button>
                    <label className="cfg-icon-btn" aria-label={`Subir un sonido para ${pl}`} title="Subir un sonido propio para este lugar"><Upload />
                      <input type="file" accept="audio/*" hidden onChange={(e) => { void addSound(e.target.files?.[0], pl); e.target.value = '' }} />
                    </label>
                  </div>
                )
              })}
            </div>
            <p className="cfg-hint">Los lugares se agregan, quitan o renombran en Recepción, con el lápiz al lado de "Llamar a".</p>
        </>}

        {page === 'look' && <>
          <h2>Tema</h2>
          <div className="cfg-list"><Row icon={<Monitor />} title="Luz y tema de noche de este equipo" sub={lightSummary} onClick={() => go('device/light')} /></div>
          <button className="cfg-brand" onClick={() => up({ theme: 'chapa', images: { ...s.images, background: 'preset:pared-logo', fit: 'cover', backgroundDim: 10, general: 'preset:pared-lisa', generalDim: 55 }, contrast: { ...s.contrast, welcomeLogo: false, textShadow: true } })}>
            <span className="cfg-brand-sw"><i style={{ background: '#ffe94a' }} /><i style={{ background: '#c9a04a' }} /><i style={{ background: '#f7f5f0' }} /><i style={{ background: '#5a6e95' }} /><i style={{ background: '#141c2c' }} /></span>
            <span><b>Aplicar la marca Elvis completa</b><small>Tema Chapa Elvis, la pared con el logo en la bienvenida, la pared lisa en el resto y los botones con los colores de la marca. Después podés cambiar cualquier cosa.</small></span>
          </button>
          <div className="cfg-grid">
            {allThemes(s).map((t) => (
              <div key={t.key} className={`cfg-theme${s.theme === t.key ? ' on' : ''}`}>
                <button className="cfg-theme-main" onClick={() => up({ theme: t.key })}>
                  <span className="cfg-swatch" style={{ background: t.vars['--t-bg'] ?? '#070707' }}>
                    <i style={{ background: t.vars['--t-panel'] ?? '#121212' }} /><i style={{ background: t.vars['--t-neon'] ?? '#fff459' }} /><i style={{ background: t.vars['--t-fire'] ?? '#e83000' }} />
                  </span>
                  <span className="cfg-theme-name"><span className="cfg-radio">{s.theme === t.key && <Check />}</span><span>{t.label}{t.edited && <small className="cfg-tag">Personalizado</small>}</span></span>
                </button>
                <div className="cfg-row-btns">
                  <button onClick={() => editTheme(t)}><Palette /> {isBuiltInTheme(t.key) ? 'Personalizar' : 'Editar'}</button>
                  {isBuiltInTheme(t.key)
                    ? t.edited && <button onClick={() => confirmThen(`¿Volver "${builtInTheme(t.key)!.label}" a sus colores originales?`, 'Volver al original', () => up({ customThemes: s.customThemes.filter((c) => c.key !== t.key) }))}><RotateCcw /> Original</button>
                    : <button aria-label="Quitar" onClick={() => confirmThen(`¿Quitar el tema "${t.label}"?`, 'Quitar', () => up({ customThemes: s.customThemes.filter((c) => c.key !== t.key), theme: s.theme === t.key ? 'elvis' : s.theme }))}><Trash2 /></button>}
                </div>
              </div>
            ))}
            {!draft && <button className="cfg-pick cfg-add" onClick={() => editTheme({ key: uid('propio'), label: 'Mi tema', vars: {} })}><Plus /><span>Crear un tema propio<small>Elegí tus colores</small></span></button>}
          </div>
          {draft && (
            <div className="cfg-card cfg-theme-editor">
              <h2>{isBuiltInTheme(draft.key) ? `Personalizar "${builtInTheme(draft.key)!.label}"` : s.customThemes.some((c) => c.key === draft.key) ? 'Editar tema' : 'Nuevo tema'}</h2>
              <label className="cfg-field"><span>Nombre<small>Cómo se va a llamar este tema en la lista</small></span><input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} /></label>
              <p className="cfg-hint">Cada color tiene un ejemplo de dónde aparece. Tocá el cuadrado de color para cambiarlo: el selector se abre donde haya lugar, sin tapar la fila. Al final, cómo queda todo junto en el Tótem y la Pantalla de turnos.</p>
              {COLOR_GROUPS.map((g) => <div key={g}>
                <h3>{g}</h3>
                <div className="cfg-colors">
                  {COLOR_FIELDS.filter((f) => f[4] === g).map(([k, name, d, hint]) => (
                    <ColorRow key={k} name={name} hint={hint} value={hex6(draft.vars[k] || d || readable(draft.vars).vars[k])} example={<ColorExample k={k} v={readable(draft.vars).vars} />} set={(c) => setDraft((dr) => dr && { ...dr, vars: { ...dr.vars, [k]: c } })} />
                  ))}
                </div>
              </div>)}
              {(() => { const r = readable(draft.vars), w = themeWarnings(draft.vars); return (r.fixed.length > 0 || w.length > 0) && (
                <div className="cfg-legible">
                  {r.fixed.length > 0 && <p><b>Ajustado para que se pueda leer:</b> {r.fixed.join(', ')}. Con los colores elegidos el texto no se leía encima, así que se usa un tono parecido que sí se lee (lo ves en los ejemplos y abajo).</p>}
                  {w.map((x) => <p key={x}><b>Atención:</b> {x}</p>)}
                </div>) })()}
              <h3>Cómo queda</h3>
              <p className="cfg-hint">Elegí con qué luz mirarlo: la luz de la sala o del sol se refleja en la pantalla y hace que todo se vea más lavado. Si con "Con sol" algo se pierde, no conviene usar el tema en una pantalla cerca de una ventana.</p>
              <div className="pv-light" role="radiogroup" aria-label="Luz alrededor de la pantalla">
                {['Sala oscura', 'Sala iluminada', 'Con sol'].map((l, i) => <button key={l} role="radio" aria-checked={pvLight === i} className={pvLight === i ? 'on' : ''} onClick={() => setPvLight(i)}>{l}</button>)}
              </div>
              {(() => { const v = readable(draft.vars).vars; const card = { background: v['--t-panel'], border: `2px solid ${v['--t-line']}` }; return (
                <div className={`cfg-preview pv-glare-${pvLight}`} style={{ background: v['--t-bg'], color: v['--t-ink'] }}>
                  <div className="pv-col">
                    <small className="pv-tag" style={{ color: v['--t-mute'] }}>Tótem</small>
                    <b className="pv-title">Bienvenido!</b>
                    <div className="pv-card" style={card}><b>Comprar un auto</b><span style={{ color: v['--t-mute'] }}>0 km o usado</span></div>
                    <i className="pv-btn" style={{ background: v['--t-neon'], color: v['--t-on-neon'] }}>Tocá para empezar</i>
                  </div>
                  <div className="pv-col">
                    <small className="pv-tag" style={{ color: v['--t-mute'] }}>Pantalla de turnos</small>
                    <div className="pv-card" style={card}><span style={{ color: v['--t-mute'] }}>Llamando</span><b style={{ color: v['--t-accent'], fontSize: 30 }}>K001</b><span>Box 1</span></div>
                    <div className="pv-row" style={{ ...card, outline: `2px solid ${v['--t-fire']}`, outlineOffset: -2 }}><i className="cx-pos" style={{ background: v['--t-fire'], color: v['--t-on-fire'] }}>1</i><b>K002</b><span style={{ color: v['--t-mute'] }}>Próximo</span></div>
                    <div className="pv-row" style={card}><span className="cx-in" style={{ background: v['--t-panel-2'] }}>K003</span><span style={{ color: v['--t-ok'] }}>✓ Atendido</span><span style={{ color: v['--t-bad'] }}>✕ Se fue</span></div>
                  </div>
                </div>) })()}
              <div className="cfg-actions">
                <button className="cfg-ghost" onClick={() => setDraft(null)}>Cancelar</button>
                <button className="cfg-primary" onClick={() => {
                  // Los tonos intermedios se recalculan solo si cambió el color del que salen (así un tema de fábrica conserva los suyos).
                  const v = { ...draft.vars }
                  if (v['--t-panel'] !== draftBase['--t-panel'] && v['--t-panel-2'] === draftBase['--t-panel-2']) v['--t-panel-2'] = v['--t-panel']
                  if (v['--t-ink'] !== draftBase['--t-ink'] && v['--t-mute'] === draftBase['--t-mute']) v['--t-mute'] = hex6(v['--t-ink']) + 'aa'
                  const t = { ...draft, vars: v }
                  up({ customThemes: [...s.customThemes.filter((c) => c.key !== t.key), t], theme: t.key }); setDraft(null)
                }}><Check /> Guardar y usar</button>
              </div>
            </div>
          )}
          <h2>Botones y marcos</h2>
          <p className="cfg-hint">La forma de los botones, tarjetas y recuadros en todas las pantallas: Tótem, Pantalla de turnos, Recepción y Configuraciones. Cada muestra usa los colores del tema elegido.</p>
          <div className="shp-grid">
            {SHAPES.map((sh) => (
              <button key={sh.key} className={`shp shp-${sh.key}${(s.shape ?? 'actual') === sh.key ? ' on' : ''}`} style={{ ['--rk' as string]: sh.rk }} onClick={() => up({ shape: sh.key })}>
                <span className="shp-demo"><span className="shp-card"><b>Comprar un auto</b><small>0 km o usado</small></span><span className="shp-btn">Tocá para empezar</span></span>
                <span className="shp-name"><span className="cfg-radio">{(s.shape ?? 'actual') === sh.key && <Check />}</span><span><b>{sh.label}</b><small>{sh.hint}</small></span></span>
              </button>
            ))}
          </div>
          <h2>Logo y legibilidad</h2>
          <p className="cfg-hint">El contorno oscuro y la sombra ayudan a que se lean sobre fondos claros o fotos. Con fondo oscuro se pueden sacar.</p>
          <Toggle label="Mostrar el logo en la bienvenida" hint="Si lo apagás, se sigue viendo en la barra de arriba y en la Pantalla de turnos" on={s.contrast.welcomeLogo} set={(v) => up({ contrast: { ...s.contrast, welcomeLogo: v } })} />
          <div className="cfg-two cfg-two-tight">
            <div>
              <h3>Logo</h3>
              <Toggle small label="Contorno" hint="Una línea oscura alrededor del logo" on={s.contrast.logoOutline} set={(v) => up({ contrast: { ...s.contrast, logoOutline: v } })} />
              <Toggle small label="Sombra" hint="Una sombra detrás del logo. Abajo elegís qué tan oscura y qué tan grande" on={s.contrast.logoShadow} set={(v) => up({ contrast: { ...s.contrast, logoShadow: v } })} />
              {s.contrast.logoShadow && <><Stepper label="Oscuridad" hint="0% es transparente, 100% es negro absoluto" value={s.contrast.logoShadowDark ?? 55} min={0} max={100} step={10} show={(v) => `${v}%`} set={(v) => up({ contrast: { ...s.contrast, logoShadowDark: v } })} /><Stepper label="Área" hint="Más grande: la sombra se abre más y se ve más difusa" value={s.contrast.logoShadowSize ?? 10} min={2} max={60} step={2} show={(v) => `${v}`} set={(v) => up({ contrast: { ...s.contrast, logoShadowSize: v } })} /></>}
            </div>
            <div>
              <h3>Letras (bienvenida y títulos)</h3>
              <Toggle small label="Contorno" hint="Una línea oscura alrededor de cada letra" on={s.contrast.textOutline} set={(v) => up({ contrast: { ...s.contrast, textOutline: v } })} />
              <Toggle small label="Sombra" hint="Una sombra suave detrás de las letras" on={s.contrast.textShadow} set={(v) => up({ contrast: { ...s.contrast, textShadow: v } })} />
            </div>
          </div>
          <div className="cfg-two">
          <ImageCard title="Logo" hint="Reemplaza el logo de Elvis en el tótem y en la Pantalla de turnos. Mejor PNG con fondo transparente."
            src={s.images.logo} busy={busy === 'logo'} pick={(f) => void setImage('logo', f)} clear={() => up({ images: { ...s.images, logo: '' } })} clearLabel="Volver al logo original" />
          </div>
          <h2>Fondos de pantalla</h2>
          <p className="cfg-hint">Cada pantalla tiene el suyo.</p>
          <div className="cfg-list">
            <Row icon={<Monitor />} title="Tótem" sub={`Bienvenida: ${bgName(s.images.background)} · resto: ${bgName(s.images.general)}`} onClick={() => go('totem/bg')} />
            <Row icon={<Tv />} title="Pantalla de turnos" sub={s.images.board ? bgName(s.images.board) : 'Igual que el tótem'} onClick={() => go('board/bg')} />
            <Row icon={<ClipboardList />} title="Recepción" sub={bgName(s.images.reception)} onClick={() => go('reception/bg')} />
          </div>
        </>}

        {page === 'device' && <>
          <p className="cfg-hint">Esto vale solo para este equipo: cada pantalla del local puede tenerlo distinto.</p>
          <h2>Qué muestra este equipo</h2>
          <p className="cfg-hint">Lo que aparece al abrir el programa en este equipo.</p>
          <div className="cfg-grid reg-modes">
            {START.map(([k, label, hint]) => <button key={k} className={`cfg-pick${start === k ? ' on' : ''}`} onClick={() => { saveStart(k); tick((n) => n + 1) }}>
              <span className="cfg-pick-main"><span className="cfg-radio">{start === k && <Check />}</span><span>{label}<small>{hint}</small></span></span>
            </button>)}
          </div>
          <h2>Pantalla</h2>
          <div className="cfg-list"><Row icon={<Monitor />} title="Luz y pantalla" sub={lightSummary} onClick={() => go('device/light')} /></div>
          <Toggle label="Pantalla completa" hint="Oculta la barra del navegador. Si alguien la cierra, vuelve al tocar la pantalla. Recomendado para el tótem." on={s.security.fullscreen} set={(v) => { up({ security: { ...s.security, fullscreen: v } }); if (v) enterFullscreen(); else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}) }} />
          <div className="cfg-now"><FullscreenButton className="osk-toggle" withLabel /></div>
          <h2>Teclado</h2>
          <Choice label="Teclado en pantalla" hint="Para escribir en Configuraciones y Recepción sin un teclado conectado" value={['auto', 'always', 'never'].indexOf(s.keyboard ?? 'auto')} options={[[0, 'Automático (pantallas táctiles)'], [1, 'Siempre'], [2, 'Nunca']]} set={(v) => up({ keyboard: (['auto', 'always', 'never'] as const)[v] })} />
          <div className="cfg-now"><KeyboardButton /></div>
          <SecurityTab s={s} up={up} Toggle={Toggle} part="menu" />
        </>}

        {page === 'device/light' && <>
          <p className="cfg-hint">Esto vale solo para este equipo: el tótem al lado de la puerta y el televisor de la sala pueden tener luz distinta.</p>
          <h2>Luz del lugar</h2>
          <Choice label="¿Cuánta luz hay alrededor de la pantalla?" hint={dev.light === 'bright' ? 'Mucha luz: bordes más gruesos, las letras suaves pasan a letra normal y sin brillos alrededor de los códigos. Para una pantalla cerca de una ventana o de la puerta.' : dev.light === 'dim' ? 'Poca luz: en los temas claros baja un poco el blanco para que no encandile. Los temas oscuros quedan igual.' : 'Normal: se ve tal como está el tema.'} value={['normal', 'bright', 'dim'].indexOf(dev.light)} options={[[0, 'Normal'], [1, 'Mucha luz'], [2, 'Poca luz']]} set={(v) => upDev({ light: (['normal', 'bright', 'dim'] as const)[v] })} />
          <h2>Tipo de pantalla</h2>
          <Choice label="¿Qué pantalla es este equipo?" hint={dev.screen === 'tv' ? 'Televisor: deja un margen del 5 % en los bordes (muchos televisores recortan la imagen) y agranda las letras chicas para leerlas de lejos.' : dev.screen === 'kiosk' ? 'Tótem táctil: teclas y botones con borde bien marcado, para verlos parado y en ángulo.' : dev.screen === 'phone' ? 'Celular o tablet: el botón del menú va abajo al centro para no tapar los botones.' : 'Automático: se ajusta solo según el tamaño de la pantalla.'} value={['auto', 'tv', 'kiosk', 'phone'].indexOf(dev.screen)} options={[[0, 'Automático'], [1, 'Televisor'], [2, 'Tótem táctil'], [3, 'Celular o tablet']]} set={(v) => upDev({ screen: (['auto', 'tv', 'kiosk', 'phone'] as const)[v] })} />
          <div className="cfg-now"><button className="cfg-ghost" onClick={() => setTestCard(true)}><Monitor /> Pantalla de prueba</button></div>
          <p className="cfg-hint">Escalones de gris y letras de muestra con los colores del tema. Sirve para ajustar el brillo y el contraste del televisor el día que se instala: tienen que distinguirse todos los cuadros.</p>
          <h2>Tema de noche</h2>
          <Toggle label="Cambiar de tema a la noche" hint={dev.night.on ? `De ${pad(dev.night.from)} a ${pad(dev.night.to)} usa "${allThemes(s).find((t) => t.key === dev.night.theme)?.label ?? ''}"; el resto del día, el tema de Apariencia. ${isNight(dev) ? 'Ahora es de noche.' : 'Ahora es de día.'}` : 'Usa siempre el tema elegido en Apariencia'} on={dev.night.on} set={(v) => upDev({ night: { ...dev.night, on: v } })} />
          {dev.night.on && <div className="cfg-indent">
            <Stepper label="Desde las" hint="A esta hora cambia al tema de noche" value={hourOf(dev.night.from)} min={0} max={23} step={1} show={(h) => `${String(h).padStart(2, '0')}:00`} set={(h) => upDev({ night: { ...dev.night, from: `${String(h).padStart(2, '0')}:00` } })} />
            <Stepper label="Hasta las" hint="A esta hora vuelve al tema de día" value={hourOf(dev.night.to)} min={0} max={23} step={1} show={(h) => `${String(h).padStart(2, '0')}:00`} set={(h) => upDev({ night: { ...dev.night, to: `${String(h).padStart(2, '0')}:00` } })} />
            <h3>Tema de noche</h3>
            <div className="cfg-grid reg-modes">
              {allThemes(s).map((t) => <button key={t.key} className={`cfg-pick${dev.night.theme === t.key ? ' on' : ''}`} onClick={() => upDev({ night: { ...dev.night, theme: t.key } })}>
                <span className="cfg-pick-main"><span className="cfg-radio">{dev.night.theme === t.key && <Check />}</span><span>{t.label}</span></span>
              </button>)}
            </div>
          </div>}
        </>}

        {page === 'net' && <NetTab onQr={() => go('net/qr')} />}
        {page === 'net/qr' && <QrTab />}
        {page === 'security' && <SecurityTab s={s} up={up} Toggle={Toggle} />}
        {page === 'data' && <>
          <SecurityTab s={s} up={up} Toggle={Toggle} part="data" />
          <h2>Restablecer valores de fábrica</h2>
        <p className="cfg-hint">Vuelve todo a como venía. Se pierden sonidos, temas, imágenes y botones propios.</p>
        <button className="cfg-reset" onClick={() => confirmThen('¿Volver toda la configuración a como venía de fábrica? Se pierden los sonidos, temas e imágenes propios.' + (loadNet().mode !== 'solo' ? ' Como este equipo está conectado con los demás, también cambia en todos los demás equipos.' : ''), 'Restablecer', () => { const d = defaultSettings(); setS(d); saveSettings(d) })}><RotateCcw /> Restablecer todo</button></>}
      </main>

      {testCard && <TestCard onClose={() => setTestCard(false)} />}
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

type Page = '' | 'totem' | 'totem/steps' | 'totem/reasons' | 'totem/texts' | 'totem/bg' | 'board' | 'board/bg' | 'reception' | 'reception/bg' | 'sound' | 'sound/places' | 'sound/edit' | 'look' | 'device' | 'device/light' | 'net' | 'net/qr' | 'security' | 'data'
const PAGE_KEYS: Record<string, true> = Object.fromEntries(['', 'totem', 'totem/steps', 'totem/reasons', 'totem/texts', 'totem/bg', 'board', 'board/bg', 'reception', 'reception/bg', 'sound', 'sound/places', 'sound/edit', 'look', 'device', 'device/light', 'net', 'net/qr', 'security', 'data'].map((k) => [k, true]))

/** Qué muestra este equipo al abrir el programa (de cada equipo, no se comparte por Wi-Fi). */
export function loadStart() { try { return localStorage.getItem('elvis-start') || 'totem' } catch { return 'totem' } }
function saveStart(v: string) { try { localStorage.setItem('elvis-start', v) } catch {}; noteStart(v) }

/** Una fila de la lista de Ajustes, como en el celular: ícono, título, resumen y flecha. */
/** Pantalla de prueba: escalones de gris y textos con los colores del tema, para ajustar el televisor. Se cierra tocando. */
function TestCard({ onClose }: { onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }; document.addEventListener('keydown', k, true); return () => document.removeEventListener('keydown', k, true) }, [onClose])
  const darks = [0, 2, 4, 6, 8, 10, 12, 15, 20, 25]
  const lights = [75, 80, 85, 88, 91, 94, 96, 98, 100]
  const g = (p: number) => { const v = Math.round((p / 100) * 255); return `rgb(${v},${v},${v})` }
  return (
    <div className="tcard" role="dialog" aria-label="Pantalla de prueba" onClick={onClose}>
      <p className="tcard-tip">Oscuros: tienen que verse separados al menos desde el segundo cuadro. Si se ven todos negros, subí el brillo del televisor o elegí "Mucha luz".</p>
      <div className="tcard-steps">{darks.map((p) => <i key={p} style={{ background: g(p) }}><small>{p}%</small></i>)}</div>
      <div className="tcard-steps">{lights.map((p) => <i key={p} style={{ background: g(p), color: '#000' }}><small>{p}%</small></i>)}</div>
      <p className="tcard-tip">Claros: tienen que distinguirse hasta el penúltimo. Si se ven todos blancos, bajá el contraste del televisor.</p>
      <div className="tcard-text">
        <span style={{ fontSize: '9vh', color: 'var(--t-accent)' }}>K001</span>
        <span style={{ fontSize: '4vh' }}>Acercate a Box 1</span>
        <span style={{ fontSize: '2.2vh', color: 'var(--t-mute)' }}>hace 12 min · la letra más chica de la Pantalla de turnos</span>
        <span className="tcard-boxes"><i>Tecla</i><i>Tecla</i><i className="on">Elegido</i></span>
      </div>
      <p className="tcard-tip">Tocá en cualquier lado para cerrar.</p>
    </div>
  )
}

function Row({ icon, title, sub, onClick }: { icon: ReactNode; title: string; sub?: string; onClick: () => void }) {
  return <button className="cfg-row" onClick={onClick}><span className="cfg-row-icon">{icon}</span><span className="cfg-row-text"><b>{title}</b>{sub && <small>{sub}</small>}</span><ChevronRight className="cfg-chev" /></button>
}

/** Una fila del editor de colores: ejemplo, nombre y explicación, y el cuadrado que abre el selector. */
function ColorRow({ name, hint, value, example, set }: { name: string; hint: string; value: string; example: ReactNode; set: (c: string) => void }) {
  const row = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  return (
    <div ref={row} className={`cfg-color${open ? ' open' : ''}`}>
      {example}<span>{name}<small>{hint}</small></span>
      <button type="button" className="cfg-swatch-btn" aria-label={`Cambiar ${name}`} aria-expanded={open} style={{ background: value }} onClick={() => setOpen((o) => !o)} />
      {open && <ColorPop value={value} onChange={set} onClose={() => setOpen(false)} anchor={row} />}
    </div>
  )
}
function Toggle({ label, hint, on, set, small }: { label: string; hint?: string; on: boolean; set: (v: boolean) => void; small?: boolean }) {
  return (
    <button role="switch" aria-checked={on} className={`cfg-toggle${on ? ' on' : ''}${small ? ' small' : ''}`} onClick={() => set(!on)}>
      <span><b>{label}</b>{hint && <small>{hint}</small>}</span>
      <i className="cfg-switch"><i /></i>
    </button>
  )
}
function Fixed({ n, label, hint }: { n: string; label: string; hint?: string }) {
  return <div className="cfg-fixed"><span className="cfg-fixed-n">{n}</span><span className="cfg-fixed-t"><b>{label}</b>{hint && <small>{hint}</small>}</span><small>Siempre</small></div>
}
function Stepper({ label, hint, value, min, max, step, show, set }: { label: string; hint?: string; value: number; min: number; max: number; step: number; show: (v: number) => string; set: (v: number) => void }) {
  return (
    <div className="cfg-stepper"><span><b>{label}</b>{hint && <small>{hint}</small>}</span>
      <div><button aria-label="Menos" disabled={value <= min} onClick={() => set(Math.max(min, value - step))}>−</button><output>{show(value)}</output><button aria-label="Más" disabled={value >= max} onClick={() => set(Math.min(max, value + step))}>+</button></div>
    </div>
  )
}
function Choice({ label, hint, value, options, set }: { label: string; hint?: string; value: number; options: [number, string][]; set: (v: number) => void }) {
  return (
    <div className="cfg-choice"><span><b>{label}</b>{hint && <small>{hint}</small>}</span>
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
