'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Link2, MonitorSmartphone, Pencil, Power, RefreshCw, Trash2, Tv } from 'lucide-react'
import { toast } from 'sonner'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DeskSection, Notice, Pill, Status } from '@/features/platform/components/desk'
import { cleanTvSettings, themeColors, TV_ORIENTATIONS, TV_THEMES, TV_VIEWS, type TvSettings } from '@/features/tv/options'
import {
  approveTvCode, checkTvManifest, deleteTvScreen, getTvScreens, saveTvScreen, saveTvSystem, setTvScreenStatus,
  type TvBackgroundUpload, type TvScreenRow, type TvSystemSettings,
} from '../actions/tv'
import { CHECK_EVERY_OPTIONS, describePolicy } from '@/features/updates/policy'

import { ToggleRow } from './deskFields'
import { site } from '@/features/site'

const ONLINE_MS = 90_000

function rowSettings(s: TvScreenRow): TvSettings {
  return cleanTvSettings({
    name: s.name, view: s.view, orientation: s.orientation, theme: s.theme,
    colors: { bg: s.colorBg, panel: s.colorPanel, text: s.colorText, accent: s.colorAccent },
    backgroundMode: s.backgroundMode, backgroundUrl: s.backgroundUrl, backgroundDim: s.backgroundDim, overscan: s.overscan, followAuto: s.followAuto,
    updates: { auto: s.updAuto, everyHours: s.updEveryHours, when: s.updWhen as 'ready' | 'window', from: s.updFrom, to: s.updTo },
  })
}

function since(value: string | null) {
  if (!value) return 'nunca'
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60_000)
  if (minutes < 1) return 'recién'
  if (minutes < 60) return `hace ${minutes} min`
  if (minutes < 1440) return `hace ${Math.floor(minutes / 60)} h`
  return `hace ${Math.floor(minutes / 1440)} días`
}

/** Achica la imagen a 1920 px y la pasa a JPEG antes de subirla. */
async function shrinkImage(file: File): Promise<TvBackgroundUpload> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('No se pudo leer la imagen.'))
      el.src = url
    })
    const scale = Math.min(1, 1920 / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    const data = canvas.toDataURL('image/jpeg', 0.82).split(',')[1]
    return { data, mime: 'image/jpeg' }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function TotemScreens({ canEdit }: { canEdit: boolean }) {
  const [screens, setScreens] = useState<TvScreenRow[]>([])
  const [system, setSystem] = useState<TvSystemSettings>({ tvAutoApprove: false, tvAppUpdates: true, tvManifestUrl: '' })
  const [savedSystem, setSavedSystem] = useState(system)
  const [loading, setLoading] = useState(true)
  const [code, setCode] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [origin, setOrigin] = useState('')
  const [, setTick] = useState(0)
  // Opciones tocadas y sin guardar: ninguna recarga las pisa.
  const touched = useRef(false)
  const editSystem = (next: TvSystemSettings) => { touched.current = true; setSystem(next) }

  const load = useCallback(async (withSystem = true) => {
    setLoading(true)
    const response = await getTvScreens()
    setLoading(false)
    if (!response.success) { if (withSystem) toast.error(response.error); return }
    setScreens(response.data.screens)
    // El refresco automático solo actualiza la lista: no pisa opciones que se están editando.
    if (withSystem && !touched.current) { setSystem(response.data.system); setSavedSystem(response.data.system) }
  }, [])

  useEffect(() => {
    const first = window.setTimeout(() => { setOrigin(window.location.origin); void load() }, 0)
    // Estado en línea y TV nuevos esperando: se actualiza solo mientras la pestaña está abierta.
    const timer = window.setInterval(() => { void load(false); setTick((t) => t + 1) }, 15_000)
    return () => { window.clearTimeout(first); window.clearInterval(timer) }
  }, [load])

  async function approve() {
    const response = await approveTvCode(code)
    if (!response.success) { toast.error(response.error); return }
    setCode('')
    toast.success(`Pantalla vinculada: ${response.data.name}. El TV sigue solo.`)
    void load()
  }

  async function toggle(screen: TvScreenRow) {
    const response = await setTvScreenStatus(screen.id, screen.status === 'disabled' ? 'active' : 'disabled')
    if (!response.success) { toast.error(response.error); return }
    setScreens((list) => list.map((s) => (s.id === screen.id ? response.data : s)))
  }

  async function remove(screen: TvScreenRow) {
    if (!window.confirm(`¿Borrar "${screen.name}"? El TV va a pedir vincularse de nuevo.`)) return
    const response = await deleteTvScreen(screen.id)
    if (!response.success) { toast.error(response.error); return }
    setScreens((list) => list.filter((s) => s.id !== screen.id))
  }

  async function saveSystem() {
    const response = await saveTvSystem(system)
    if (!response.success) { toast.error(response.error); return }
    touched.current = false
    setSystem(response.data)
    setSavedSystem(response.data)
    toast.success('Guardado.')
  }

  const waiting = screens.filter((s) => s.status === 'pending' && s.pairExpiresAt && new Date(s.pairExpiresAt).getTime() > Date.now())
  const paired = screens.filter((s) => s.status !== 'pending')

  return (
    <div className="max-w-4xl space-y-8">
      <DeskSection title="Vincular una pantalla" actions={<Pill size="sm" variant="plain" onClick={() => void load()} disabled={loading}><RefreshCw className={loading ? 'animate-spin' : ''} /> Actualizar</Pill>}>
        <div className="grid gap-4 rounded-md border bg-card p-4 md:grid-cols-[1fr_auto] md:items-end">
          <div className="grid gap-1.5">
            <Label htmlFor="tv-code">Código que muestra el TV (6 números)</Label>
            <Input id="tv-code" inputMode="numeric" className="h-11 max-w-60 font-mono text-[22px] tracking-[0.3em]" placeholder="000000" value={code} maxLength={7}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} onKeyDown={(e) => { if (e.key === 'Enter' && code.length === 6) void approve() }} disabled={!canEdit} />
          </div>
          <Pill variant="primary" disabled={!canEdit || code.length !== 6} onClick={() => void approve()}><Link2 /> Vincular pantalla</Pill>
        </div>
        {waiting.length > 0 && (
          <p className="mt-2 text-[13px] text-muted-foreground">TV esperando: {waiting.map((s) => `${s.model || s.platform || 'TV'} (${s.lastIp || 'sin IP'})`).join(' · ')}</p>
        )}
        <div className="mt-4 grid gap-3 text-[13px] md:grid-cols-2">
          <div className="rounded-md border bg-card p-4">
            <div className="mb-1 flex items-center gap-2 font-medium"><Tv className="size-4" /> Android TV / Google TV</div>
            <ol className="list-decimal space-y-1 pl-4 text-muted-foreground">
              <li>Instalá la app <b>{site.apps.tvName}</b> (archivo APK; ver <span className="font-mono">apps/tv-android/</span>).</li>
              <li>Se abre sola al prender el TV. Elegí <b>Automática</b> para que busque el sistema en la red, o <b>Manual</b> y escribí la dirección.</li>
              <li>Ingresá acá el código que aparece en el TV.</li>
              <li>Elegí orientación, qué muestra y la apariencia (todo con el control remoto).</li>
            </ol>
          </div>
          <div className="rounded-md border bg-card p-4">
            <div className="mb-1 flex items-center gap-2 font-medium"><MonitorSmartphone className="size-4" /> Otro Smart TV o computadora</div>
            <ol className="list-decimal space-y-1 pl-4 text-muted-foreground">
              <li>Abrí en el navegador del TV: <span className="break-all font-mono text-foreground">{origin}/tv-app</span></li>
              <li>Seguí los mismos pasos e ingresá acá el código.</li>
            </ol>
            <p className="mt-2 text-muted-foreground">Dirección para la conexión manual: <span className="break-all font-mono text-foreground">{origin}</span>{/localhost|127\.0\.0\.1/.test(origin) && ' (desde el TV usá la IP de esta computadora en la red, por ejemplo 192.168.1.20:3000)'}</p>
          </div>
        </div>
      </DeskSection>

      <DeskSection title="Pantallas vinculadas" count={paired.length}>
        {paired.length === 0 ? (
          <Notice>Todavía no hay pantallas. Instalá la app en el TV (o abrí /tv-app en su navegador) y vinculala con el código.</Notice>
        ) : (
          <div className="divide-y rounded-md border bg-card">
            {paired.map((s) => {
              const online = s.status === 'active' && s.lastSeenAt && Date.now() - new Date(s.lastSeenAt).getTime() < ONLINE_MS
              const settings = rowSettings(s)
              const colors = themeColors(settings)
              return editing === s.id ? (
                <div key={s.id} className="p-3">
                  <ScreenEditor screen={s} onCancel={() => setEditing(null)} onSaved={(row) => { setScreens((list) => list.map((x) => (x.id === row.id ? row : x))); setEditing(null) }} />
                </div>
              ) : (
                <div key={s.id} className={`flex flex-wrap items-center gap-4 px-4 py-3 ${s.status === 'disabled' ? 'opacity-60' : ''}`}>
                  <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded border text-[13px] font-bold" style={{ background: colors.bg, color: colors.accent, transform: settings.orientation === 'landscape' ? undefined : 'scale(.7) rotate(90deg)' }}>A007</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[14px] font-medium">
                      {s.name}
                      {s.status === 'disabled' ? <Status tone="idle">Desactivada</Status> : online ? <Status tone="ok">En línea</Status> : <Status tone="warn">Sin conexión · {since(s.lastSeenAt)}</Status>}
                    </div>
                    <div className="text-[12px] text-muted-foreground">
                      {TV_VIEWS.find((v) => v.value === settings.view)?.label} · {TV_ORIENTATIONS.find((v) => v.value === settings.orientation)?.label} · Tema {TV_THEMES.find((v) => v.value === settings.theme)?.label.toLowerCase()}
                      {settings.backgroundMode !== 'none' && ' · con imagen de fondo'}
                    </div>
                    <div className="text-[12px] text-muted-foreground">
                      {[s.platform === 'android-tv' ? `App ${s.appVersion || ''}`.trim() : 'Navegador', s.model, s.lastIp].filter(Boolean).join(' · ')}
                      {s.followAuto && s.autoConfigVersion && ` · configuración automática ${s.autoConfigVersion}`}
                      {` · ${describePolicy(rowSettings(s).updates)}`}
                    </div>
                  </div>
                  {canEdit && (
                    <div className="flex gap-2">
                      <Pill size="sm" variant="plain" onClick={() => setEditing(s.id)}><Pencil /> Editar</Pill>
                      <Pill size="sm" variant="plain" onClick={() => void toggle(s)} title={s.status === 'disabled' ? 'Activar' : 'Desactivar'}><Power /> {s.status === 'disabled' ? 'Activar' : 'Desactivar'}</Pill>
                      <Pill size="sm" variant="plain" onClick={() => void remove(s)} aria-label={`Borrar ${s.name}`}><Trash2 /></Pill>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </DeskSection>

      <DeskSection title="Conexión y configuración automática">
        <div className="divide-y rounded-md border bg-card">
          <ToggleRow label="Vincular solos los TV de la red local" hint="Un TV conectado a la misma red del local queda vinculado sin ingresar el código. Desde internet siempre pide el código." checked={system.tvAutoApprove} onChange={(v) => editSystem({ ...system, tvAutoApprove: v })} disabled={!canEdit} />
          <ToggleRow label="Actualizar sola la app de los TV" hint="Interruptor general. Encendido: cada pantalla se actualiza según su horario (en Editar). Apagado: ninguna se actualiza sola." checked={system.tvAppUpdates} onChange={(v) => editSystem({ ...system, tvAppUpdates: v })} disabled={!canEdit} />
        </div>
        <ManifestField value={system.tvManifestUrl} onChange={(v) => editSystem({ ...system, tvManifestUrl: v })} disabled={!canEdit} />
        {canEdit && (
          <div className="mt-3 flex justify-end">
            <Pill variant="primary" disabled={JSON.stringify(system) === JSON.stringify(savedSystem)} onClick={() => void saveSystem()}>Guardar</Pill>
          </div>
        )}
      </DeskSection>
    </div>
  )
}

function ManifestField({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const [result, setResult] = useState<string>('')
  const [testing, setTesting] = useState(false)
  async function test() {
    setTesting(true)
    const response = await checkTvManifest(value)
    setTesting(false)
    if (!response.success) { setResult(`✗ ${response.error}`); return }
    const m = response.data
    setResult([
      '✓ Se leyó bien.',
      m.server?.url ? `Sistema: ${m.server.url}.` : '',
      m.app ? `App: versión ${m.app.versionName || m.app.versionCode}.` : 'Sin versión de la app.',
      m.config ? `Configuración: ${m.config.version}.` : 'Sin configuración automática.',
    ].filter(Boolean).join(' '))
  }
  return (
    <div className="mt-4 grid gap-1.5">
      <Label htmlFor="tv-manifest">Punto de configuración automática</Label>
      <div className="flex flex-wrap gap-2">
        <Input id="tv-manifest" className="min-w-0 flex-1" placeholder="https://…/tv.json (se define más adelante)" value={value} maxLength={500} onChange={(e) => onChange(e.target.value)} disabled={disabled} />
        <Pill variant="plain" disabled={disabled || !value.trim() || testing} onClick={() => void test()}>{testing ? 'Probando…' : 'Probar'}</Pill>
      </div>
      <p className="text-[12px] text-muted-foreground">
        Un archivo JSON publicado en una dirección https. De ahí los TV toman solos la dirección del sistema, las versiones nuevas de la app y la configuración (tema, orientación, fondo…) de las pantallas que la siguen. Vacío: no se usa.
      </p>
      {result && <p className={`text-[13px] ${result.startsWith('✓') ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'}`}>{result}</p>}
      <details className="text-[12px] text-muted-foreground">
        <summary className="cursor-pointer">Formato del archivo</summary>
        <pre className="mt-2 overflow-x-auto rounded-md border bg-muted/40 p-3 font-mono text-[12px] text-foreground">{`{
  "server": { "url": "https://www.example.com" },
  "app": {
    "versionCode": 2, "versionName": "1.1.0",
    "apkUrl": "https://…/site-tv-1.1.0.apk",
    "sha256": "<huella SHA-256 del APK>"
  },
  "config": {
    "version": "2026-12-10",
    "theme": "yellow", "orientation": "landscape", "view": "board",
    "backgroundMode": "url", "backgroundUrl": "https://…/salon.jpg", "backgroundDim": 50
  }
}`}</pre>
      </details>
    </div>
  )
}

function ScreenEditor({ screen, onCancel, onSaved }: { screen: TvScreenRow; onCancel: () => void; onSaved: (row: TvScreenRow) => void }) {
  const [form, setForm] = useState<TvSettings>(rowSettings(screen))
  const [upload, setUpload] = useState<TvBackgroundUpload | undefined>(undefined)
  const [preview, setPreview] = useState<string>(screen.backgroundMime ? `/api/tv/background/${screen.id}?v=${screen.configVersion}` : '')
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof TvSettings>(key: K, value: TvSettings[K]) => setForm((f) => ({ ...f, [key]: value }))
  const colors = themeColors(form)
  const image = form.backgroundMode === 'upload' ? preview : form.backgroundMode === 'url' ? form.backgroundUrl : ''

  async function pick(file: File | undefined) {
    if (!file) return
    try {
      const shrunk = await shrinkImage(file)
      setUpload(shrunk)
      setPreview(`data:image/jpeg;base64,${shrunk!.data}`)
      set('backgroundMode', 'upload')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo leer la imagen.')
    }
  }

  async function save() {
    setBusy(true)
    const response = await saveTvScreen(screen.id, form, upload)
    setBusy(false)
    if (!response.success) { toast.error(response.error); return }
    toast.success('Guardado. El TV lo toma en menos de medio minuto.')
    onSaved(response.data)
  }

  const portrait = form.orientation !== 'landscape'
  return (
    <div className="grid gap-5 rounded-md border bg-background p-4 lg:grid-cols-[1fr_260px]">
      <div className="space-y-5">
        <div className="grid gap-1.5">
          <Label htmlFor="tv-name">Nombre</Label>
          <Input id="tv-name" value={form.name} maxLength={60} onChange={(e) => set('name', e.target.value)} />
        </div>
        <Choice label="Qué muestra" value={form.view} options={TV_VIEWS} onChange={(v) => set('view', v)} />
        <Choice label="Orientación" value={form.orientation} options={TV_ORIENTATIONS} onChange={(v) => set('orientation', v)} />
        <Choice label="Tema" value={form.theme} options={TV_THEMES} onChange={(v) => set('theme', v)} />
        {form.theme === 'custom' && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(['bg', 'panel', 'text', 'accent'] as const).map((key) => (
              <label key={key} className="grid gap-1 text-[13px]">
                {{ bg: 'Fondo', panel: 'Paneles', text: 'Texto', accent: 'Acento' }[key]}
                <input type="color" className="h-10 w-full cursor-pointer rounded border bg-background" value={form.colors[key]} onChange={(e) => set('colors', { ...form.colors, [key]: e.target.value })} />
              </label>
            ))}
          </div>
        )}
        <div className="grid gap-2">
          <Label>Imagen de fondo</Label>
          <div className="flex flex-wrap gap-2">
            <Pill size="sm" variant={form.backgroundMode === 'none' ? 'primary' : 'raised'} onClick={() => set('backgroundMode', 'none')}>Sin imagen</Pill>
            <label className={`inline-flex cursor-pointer items-center rounded-md border px-3 text-[13px] ${form.backgroundMode === 'upload' ? 'bg-foreground text-background' : 'bg-card'}`}>
              {preview ? 'Cambiar imagen…' : 'Subir imagen…'}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
            </label>
            {preview && form.backgroundMode !== 'upload' && <Pill size="sm" variant="raised" onClick={() => set('backgroundMode', 'upload')}>Usar la subida</Pill>}
            <Pill size="sm" variant={form.backgroundMode === 'url' ? 'primary' : 'raised'} onClick={() => set('backgroundMode', 'url')}>Dirección de una imagen</Pill>
            {preview && <Pill size="sm" variant="plain" onClick={() => { setUpload(null); setPreview(''); if (form.backgroundMode === 'upload') set('backgroundMode', 'none') }}>Quitar la subida</Pill>}
          </div>
          {form.backgroundMode === 'url' && <Input placeholder="https://…/salon.jpg" value={form.backgroundUrl} maxLength={500} onChange={(e) => set('backgroundUrl', e.target.value)} />}
          {form.backgroundMode !== 'none' && (
            <label className="grid gap-1 text-[13px]">Oscurecer la imagen: {form.backgroundDim}%
              <input type="range" min={0} max={90} step={5} value={form.backgroundDim} onChange={(e) => set('backgroundDim', Number(e.target.value))} />
            </label>
          )}
        </div>
        <label className="grid gap-1 text-[13px]">Margen para TV que recortan los bordes: {form.overscan}%
          <input type="range" min={0} max={6} step={1} value={form.overscan} onChange={(e) => set('overscan', Number(e.target.value))} />
        </label>
        <div className="rounded-md border">
          <ToggleRow label="Seguir la configuración automática" hint="Si el punto de configuración publica una configuración nueva, esta pantalla la aplica sola." checked={form.followAuto} onChange={(v) => set('followAuto', v)} />
        </div>
        <div className="grid gap-2 rounded-md border p-3">
          <span className="text-[13px] font-medium">Actualizaciones de esta pantalla</span>
          <div className="-mx-3 -mt-1 border-b">
            <ToggleRow label="Actualizar sola" hint={describePolicy(form.updates)} checked={form.updates.auto} onChange={(v) => set('updates', { ...form.updates, auto: v })} />
          </div>
          {form.updates.auto && (
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="grid gap-1 text-[13px]">Buscar versiones nuevas
                <select className="h-9 rounded-md border bg-background px-2" value={form.updates.everyHours} onChange={(e) => set('updates', { ...form.updates, everyHours: Number(e.target.value) })}>
                  {CHECK_EVERY_OPTIONS.map((h) => <option key={h} value={h}>{h === 1 ? 'Cada hora' : h === 24 ? 'Una vez por día' : `Cada ${h} horas`}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-[13px]">Instalar
                <select className="h-9 rounded-md border bg-background px-2" value={form.updates.when} onChange={(e) => set('updates', { ...form.updates, when: e.target.value as 'ready' | 'window' })}>
                  <option value="ready">Apenas estén listas</option>
                  <option value="window">En un horario (recomendado)</option>
                </select>
              </label>
              {form.updates.when === 'window' && (
                <>
                  <label className="grid gap-1 text-[13px]">Desde las
                    <input type="time" className="h-9 rounded-md border bg-background px-2" value={form.updates.from} onChange={(e) => e.target.value && set('updates', { ...form.updates, from: e.target.value })} />
                  </label>
                  <label className="grid gap-1 text-[13px]">Hasta las
                    <input type="time" className="h-9 rounded-md border bg-background px-2" value={form.updates.to} onChange={(e) => e.target.value && set('updates', { ...form.updates, to: e.target.value })} />
                  </label>
                </>
              )}
            </div>
          )}
          <p className="text-[12px] text-muted-foreground">Vale para la pantalla y para la app del TV. Con un horario, la pantalla no se interrumpe mientras se atiende: se actualiza de madrugada (hora del TV).</p>
        </div>
        <div className="flex justify-end gap-2">
          <Pill variant="plain" onClick={onCancel} disabled={busy}>Cancelar</Pill>
          <Pill variant="primary" onClick={() => void save()} disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</Pill>
        </div>
      </div>
      <div className="flex flex-col items-center gap-2">
        <span className="text-[12px] text-muted-foreground">Vista previa</span>
        <div
          className="relative flex flex-col items-center justify-center gap-1 overflow-hidden rounded-md border-4 border-neutral-800 text-center"
          style={{
            width: portrait ? 140 : 250, height: portrait ? 250 : 140,
            background: image ? `linear-gradient(${colors.bg}${Math.round((form.backgroundDim / 100) * 255).toString(16).padStart(2, '0')},${colors.bg}${Math.round((form.backgroundDim / 100) * 255).toString(16).padStart(2, '0')}),url("${image}") center/cover` : colors.bg,
            color: colors.text,
          }}
        >
          <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ opacity: 0.7 }}>{form.view === 'board' ? 'Llamando ahora' : 'Bienvenido'}</span>
          <span className="text-[30px] font-bold" style={{ color: colors.accent }}>{form.view === 'board' ? 'PC-006' : 'Tocá'}</span>
          <span className="rounded px-2 text-[10px]" style={{ background: colors.panel }}>{form.view === 'board' ? 'Acercate a Box 1' : 'Elegí el motivo'}</span>
        </div>
      </div>
    </div>
  )
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: ReadonlyArray<{ value: T; label: string; hint: string }>; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Pill key={o.value} size="sm" variant={value === o.value ? 'primary' : 'raised'} title={o.hint} onClick={() => onChange(o.value)}>{o.label}</Pill>
        ))}
      </div>
    </div>
  )
}
