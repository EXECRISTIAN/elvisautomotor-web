'use client'

import { useRef, useState } from 'react'
import { Play, Volume2 } from 'lucide-react'
import { toast } from 'sonner'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ttsPreset, TTS_PRESETS } from '@/features/ai/ttsPresets'
import { DeskSection, Notice, Pill } from '@/features/platform/components/desk'
import { ANNOUNCE_VARIABLES, DEFAULT_SCREEN_FALLBACK, DEFAULT_SCREEN_TEMPLATE, DEFAULT_VOICE_TEMPLATE, renderAnnouncement, SAMPLE_ANNOUNCE_VARS, spokenCode } from '@/features/totem/announce'
import { TOTEM_VOICE_MODES, TOTEM_VOICE_TEXT_MODES } from '@/features/totem/options'
import { CALL_SOUNDS, playAudioUrl, playCallSound } from '@/features/totem/sounds'
import { previewTotemAnnouncement, type AnnouncementPreview, type TotemSettings } from '../actions'
import { ChoiceGroup, ToggleRow } from './deskFields'

// Opciones de Panel → Tótem para lugares, frases del llamado, sonido y voz (navegador o IA).

export function TotemCallSettings({ settings, set, canEdit }: {
  settings: TotemSettings
  set: (field: string, value: boolean | string | number) => void
  canEdit: boolean
}) {
  const audio = useRef<AudioContext | null>(null)
  const [preview, setPreview] = useState<AnnouncementPreview | null>(null)
  const [testing, setTesting] = useState(false)
  const str = (field: string) => String(settings[field] ?? '')
  const preset = ttsPreset(settings.ttsProvider)
  const voiceMode = str('voiceMode')
  const volume = Number(settings.callVolume ?? 80) / 100

  const sample = {
    ...SAMPLE_ANNOUNCE_VARS,
    nombre: settings.boardShowNames ? SAMPLE_ANNOUNCE_VARS.nombre : '',
    asesor: settings.boardShowAdvisor ? SAMPLE_ANNOUNCE_VARS.asesor : '',
    lugar: settings.locationsEnabled ? SAMPLE_ANNOUNCE_VARS.lugar : '',
    indicaciones: settings.locationsEnabled && settings.showDirections ? SAMPLE_ANNOUNCE_VARS.indicaciones : '',
  }
  const screenSample = renderAnnouncement(str('screenTemplate'), sample) || DEFAULT_SCREEN_FALLBACK
  const voiceSample = renderAnnouncement(str('voiceTemplate'), sample)

  async function testSound() {
    if (str('callSound') === 'custom') {
      if (!/^https:\/\//i.test(str('callSoundUrl'))) { toast.error('Escribí la dirección https:// del sonido.'); return }
      await playAudioUrl(str('callSoundUrl'), volume)
      return
    }
    audio.current = audio.current ?? new AudioContext()
    await audio.current.resume()
    playCallSound(audio.current, str('callSound'), volume)
  }

  async function testAnnouncement() {
    setTesting(true)
    const response = await previewTotemAnnouncement(settings, str('ttsKey'))
    setTesting(false)
    if (!response.success) { toast.error(response.error); return }
    setPreview(response.data)
    for (const w of response.data.warnings) toast.warning(w)
    await testSound().catch(() => {})
    await new Promise((r) => setTimeout(r, 1200))
    if (response.data.audioUrl) await playAudioUrl(response.data.audioUrl, volume)
    else if (response.data.voiceText && 'speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(response.data.voiceText)
      u.lang = 'es-AR'
      u.rate = 0.92
      u.volume = volume
      window.speechSynthesis.speak(u)
    }
  }

  return (
    <>
      <DeskSection title="Lugares y recorridos">
        <div className="divide-y rounded-md border bg-card">
          <ToggleRow label="Llamar a un lugar" hint="Al tocar Llamar se elige a dónde va el cliente (Box 3, Financiación, Caja…). Cada usuario puede tener su lugar. Los lugares se cargan en la pestaña Lugares." checked={Boolean(settings.locationsEnabled)} onChange={(v) => set('locationsEnabled', v)} disabled={!canEdit} />
          <ToggleRow label="Indicar cómo llegar" hint="En los lugares que tengan indicaciones activadas, se muestran en la TV y se dicen en el llamado." checked={Boolean(settings.showDirections)} onChange={(v) => set('showDirections', v)} disabled={!canEdit} />
          <ToggleRow label="Aprender recorridos y sugerir el siguiente lugar" hint="Se registra por qué lugares pasa cada cliente según su motivo. Con suficientes casos, el panel sugiere a dónde llamarlo o mandarlo después." checked={Boolean(settings.learnRoutes)} onChange={(v) => set('learnRoutes', v)} disabled={!canEdit} />
        </div>
      </DeskSection>

      <DeskSection title="Frase del llamado">
        <p className="mb-3 text-[13px] text-muted-foreground">
          Escribí la frase completa. Las palabras entre llaves se completan solas; lo que va entre corchetes <span className="font-mono">[ ]</span> desaparece si falta algún dato (por ejemplo, si el cliente no dejó nombre).
        </p>
        <div className="grid gap-4">
          <TemplateField
            id="screen-template" label="En la pantalla (debajo del código)" value={str('screenTemplate')} fallback={DEFAULT_SCREEN_TEMPLATE}
            onChange={(v) => set('screenTemplate', v)} disabled={!canEdit} sample={screenSample}
          />
          <TemplateField
            id="voice-template" label="En voz alta" value={str('voiceTemplate')} fallback={DEFAULT_VOICE_TEMPLATE}
            onChange={(v) => set('voiceTemplate', v)} disabled={!canEdit || str('voiceTextMode') === 'ai'} sample={voiceSample.replace(spokenCode(SAMPLE_ANNOUNCE_VARS.codigo ?? ''), SAMPLE_ANNOUNCE_VARS.codigo ?? '')}
            note={str('voiceTextMode') === 'ai' ? 'La redacta la IA (ver Voz del llamado). Esta frase se usa si la IA no responde.' : undefined}
          />
          <div className="rounded-md border bg-card px-4 py-3">
            <div className="mb-1 text-[13px] font-medium">Datos que podés usar</div>
            <ul className="grid gap-x-6 gap-y-1 text-[12px] sm:grid-cols-2">
              {ANNOUNCE_VARIABLES.map((v) => (
                <li key={v.key}><span className="font-mono text-foreground">{`{${v.key}}`}</span> <span className="text-muted-foreground">{v.label}</span></li>
              ))}
            </ul>
          </div>
        </div>
      </DeskSection>

      <DeskSection title="Sonido de llamado" actions={<Pill size="sm" onClick={() => void testSound()}><Volume2 /> Probar sonido</Pill>}>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {CALL_SOUNDS.map((s) => (
              <Pill key={s.value} size="sm" variant={str('callSound') === s.value ? 'primary' : 'raised'} disabled={!canEdit} onClick={() => set('callSound', s.value)}>{s.label}</Pill>
            ))}
          </div>
          {str('callSound') === 'custom' && (
            <div className="grid gap-1.5">
              <Label htmlFor="sound-url">Dirección del sonido (MP3 público, https://)</Label>
              <Input id="sound-url" value={str('callSoundUrl')} maxLength={500} placeholder="https://…/llamado.mp3" onChange={(e) => set('callSoundUrl', e.target.value)} disabled={!canEdit} />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="call-volume">Volumen: {Number(settings.callVolume ?? 80)}%</Label>
              <input id="call-volume" type="range" min={5} max={100} step={5} value={Number(settings.callVolume ?? 80)} onChange={(e) => set('callVolume', Number(e.target.value))} disabled={!canEdit} />
            </div>
            <div className="grid gap-1.5">
              <Label>Repetir el llamado</Label>
              <div className="flex gap-2">
                {[1, 2, 3].map((n) => (
                  <Pill key={n} size="sm" variant={Number(settings.callRepeat ?? 1) === n ? 'primary' : 'raised'} disabled={!canEdit} onClick={() => set('callRepeat', n)}>{n === 1 ? 'Una vez' : `${n} veces`}</Pill>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Al repetir, espera a que termine el audio y hace una pausa de 2 segundos antes de volver a decirlo. Nunca vuelve a llamar sola más tarde.</p>
            </div>
          </div>
        </div>
      </DeskSection>

      <DeskSection title="Voz del llamado" actions={<Pill size="sm" variant="primary" disabled={testing} onClick={() => void testAnnouncement()}><Play /> {testing ? 'Preparando…' : 'Probar anuncio'}</Pill>}>
        <div className="space-y-5">
          {!settings.boardSound && <Notice tone="warn">El sonido de la pantalla de turnos está apagado: no se escucha nada hasta que actives “Sonido y voz al llamar”.</Notice>}
          <ChoiceGroup label="Voz" value={voiceMode as any} options={TOTEM_VOICE_MODES} onChange={(v) => set('voiceMode', v)} disabled={!canEdit} />
          {voiceMode !== 'off' && (
            <ChoiceGroup label="Qué dice" value={str('voiceTextMode') as any} options={TOTEM_VOICE_TEXT_MODES} onChange={(v) => set('voiceTextMode', v)} disabled={!canEdit} />
          )}
          {voiceMode !== 'off' && str('voiceTextMode') === 'ai' && (
            <div className="grid gap-1.5">
              <Label htmlFor="ai-instructions">Indicaciones para la IA (opcional)</Label>
              <textarea id="ai-instructions" className="min-h-16 rounded-md border bg-background px-3 py-2 text-[14px]" maxLength={600} placeholder="Ej.: Tono cálido. Nombrá siempre a Elvis Automotores. Si es Plan canje, recordá traer la cédula del auto." value={str('voiceAiInstructions')} onChange={(e) => set('voiceAiInstructions', e.target.value)} disabled={!canEdit} />
              <p className="text-[12px] text-muted-foreground">Usa el proveedor de IA de Panel → Integraciones → IA. La IA escribe una vez la frase para cada lugar y motivo; mientras no cambie nada, se repite exactamente la misma frase (y el mismo audio).</p>
            </div>
          )}
          {voiceMode === 'ai' && (
            <div className="space-y-4 rounded-md border bg-card p-4">
              <div className="grid gap-1.5">
                <Label>Servicio de voz</Label>
                <div className="flex flex-wrap gap-2">
                  {TTS_PRESETS.map((p) => (
                    <Pill key={p.value} size="sm" variant={preset.value === p.value ? 'primary' : 'raised'} disabled={!canEdit} onClick={() => set('ttsProvider', p.value)}>{p.label}</Pill>
                  ))}
                </div>
                <p className="text-[12px] text-muted-foreground">{preset.hint}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {preset.value === 'openai' && (
                  <Field id="tts-url" label="Dirección de la API" value={str('ttsBaseURL')} placeholder={preset.baseURL} onChange={(v) => set('ttsBaseURL', v)} disabled={!canEdit} />
                )}
                {(preset.value === 'openai' || preset.value === 'elevenlabs') && (
                  <Field id="tts-model" label="Modelo" value={str('ttsModel')} placeholder={preset.model} onChange={(v) => set('ttsModel', v)} disabled={!canEdit} />
                )}
                <Field id="tts-voice" label={preset.value === 'elevenlabs' ? 'ID de la voz' : 'Voz'} value={str('ttsVoice')} placeholder={preset.voice || 'ID de la voz'} onChange={(v) => set('ttsVoice', v)} disabled={!canEdit} />
                {preset.value === 'azure' && (
                  <Field id="tts-region" label="Región" value={str('ttsRegion')} placeholder={preset.region} onChange={(v) => set('ttsRegion', v)} disabled={!canEdit} />
                )}
                <Field
                  id="tts-key" label={`Clave${str('ttsKeyPreview') ? ` (guardada: ${str('ttsKeyPreview')})` : ''}`} type="password" value={str('ttsKey')}
                  placeholder={str('ttsKeyPreview') ? 'Dejala vacía para mantener la guardada' : preset.value === 'openai' ? 'Vacía = la del proveedor de IA' : 'Pegá la clave'}
                  onChange={(v) => set('ttsKey', v)} disabled={!canEdit}
                />
              </div>
              <p className="text-[12px] text-muted-foreground">La clave se guarda cifrada. Cada frase nueva genera un audio nuevo una sola vez; las siguientes veces se reutiliza el mismo audio.</p>
            </div>
          )}
          {preview && (
            <div className="rounded-md border bg-card px-4 py-3 text-[13px]">
              <div><span className="text-muted-foreground">Pantalla:</span> {preview.screenText}</div>
              <div><span className="text-muted-foreground">Voz:</span> {preview.voiceText || '(sin voz)'}</div>
              <div className="text-[12px] text-muted-foreground">{preview.audioUrl ? 'Audio creado con IA.' : voiceMode === 'off' ? '' : 'Voz del navegador.'}</div>
            </div>
          )}
        </div>
      </DeskSection>
    </>
  )
}

function TemplateField({ id, label, value, fallback, onChange, disabled, sample, note }: {
  id: string; label: string; value: string; fallback: string; onChange: (v: string) => void; disabled?: boolean; sample: string; note?: string
}) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={id}>{label}</Label>
        {!disabled && value !== fallback && <button type="button" className="text-[12px] underline underline-offset-2" onClick={() => onChange(fallback)}>Volver a la de fábrica</button>}
      </div>
      <textarea id={id} className="min-h-14 rounded-md border bg-background px-3 py-2 font-mono text-[13px]" value={value} maxLength={400} onChange={(e) => onChange(e.target.value)} disabled={disabled} />
      {note && <p className="text-[12px] text-muted-foreground">{note}</p>}
      <p className="text-[12px] text-muted-foreground">Ejemplo: <span className="text-foreground">{sample || '(vacía)'}</span></p>
    </div>
  )
}

function Field({ id, label, value, placeholder, onChange, disabled, type = 'text' }: {
  id: string; label: string; value: string; placeholder?: string; onChange: (v: string) => void; disabled?: boolean; type?: string
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} autoComplete="off" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} disabled={disabled} />
    </div>
  )
}
