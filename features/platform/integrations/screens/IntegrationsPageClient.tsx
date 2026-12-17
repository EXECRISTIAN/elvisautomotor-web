'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Bot, Copy, ExternalLink, KeyRound, Plus, Send, Trash2, Webhook } from 'lucide-react'
import { toast } from 'sonner'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { PageContainer } from '@/features/dashboard/components/PageContainer'
import { basePath } from '@/features/dashboard/lib/config'
import { AI_PROVIDER_PRESETS, aiPreset } from '@/features/ai/providers'
import { Code, DeskHeader, DeskSection, Facts, Notice, Pill, Segmented, Status } from '@/features/platform/components/desk'
import { WEBHOOK_EVENTS, WEBHOOK_PRESETS } from '@/features/webhooks/catalog'
import {
  deleteWebhook, saveAiSettings, saveWebhook, testAiSettings, testWebhook,
  type AiSettings, type ApiKeyRow, type WebhookRow,
} from '../actions'
import type { IntegrationStatus } from '@/features/integrations/registry'
import { ModulesSection } from './ModulesSection'

type Tab = 'modules' | 'connections' | 'api' | 'ai'
type Draft = { id?: string; name: string; preset: string; url: string; events: string[]; active: boolean }

const EMPTY_DRAFT: Draft = { name: '', preset: 'google-chat', url: '', events: ['lead.created', 'totem.visit.created'], active: true }
const SELECT_CLASS = 'h-9 w-full rounded-md border bg-background px-3 text-sm'

function when(value: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' })
}

function copy(text: string, what: string) {
  void navigator.clipboard?.writeText(text).then(() => toast.success(`${what} copiado`), () => toast.error('No se pudo copiar'))
}

export function IntegrationsPageClient({
  initialWebhooks,
  initialAi,
  envFallbackModel,
  apiKeys,
  initialError,
  modules,
}: {
  initialWebhooks: WebhookRow[]
  initialAi: AiSettings
  envFallbackModel: string | null
  apiKeys: ApiKeyRow[]
  initialError: string | null
  modules: IntegrationStatus[]
}) {
  const [tab, setTab] = useState<Tab>('modules')
  const [origin, setOrigin] = useState('https://tu-dominio')
  useEffect(() => { const id = requestAnimationFrame(() => setOrigin(window.location.origin)); return () => cancelAnimationFrame(id) }, [])

  const breadcrumbs = [
    { type: 'link' as const, label: 'Inicio', href: basePath },
    { type: 'page' as const, label: 'Administración' },
    { type: 'page' as const, label: 'Integraciones' },
  ]
  const header = (
    <DeskHeader
      title="Integraciones"
      meta="Módulos y servicios externos: analítica, anti-spam, pagos, avisos, API e inteligencia artificial."
    />
  )

  return (
    <PageContainer title="Integraciones" header={header} breadcrumbs={breadcrumbs}>
      <div className="min-w-0 max-w-full space-y-6 px-4 pb-24 md:px-6">
        <Segmented
          label="Sección"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'modules', label: 'Módulos' },
            { value: 'connections', label: 'Avisos a otros servicios' },
            { value: 'api', label: 'API para servicios propios' },
            { value: 'ai', label: 'Inteligencia artificial' },
          ]}
        />
        {tab === 'modules' && <ModulesSection items={modules} />}
        {initialError && tab !== 'modules' && <Notice tone="bad">{initialError}</Notice>}
        {!initialError && tab === 'connections' && <Connections initial={initialWebhooks} />}
        {!initialError && tab === 'api' && <ApiSection origin={origin} apiKeys={apiKeys} />}
        {!initialError && tab === 'ai' && <AiSection initial={initialAi} envFallbackModel={envFallbackModel} />}
      </div>
    </PageContainer>
  )
}

// ── Avisos (webhooks) ─────────────────────────────────────────────────────────

function Connections({ initial }: { initial: WebhookRow[] }) {
  const [rows, setRows] = useState(initial)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const preset = WEBHOOK_PRESETS.find((p) => p.value === draft?.preset)

  async function save() {
    if (!draft) return
    setBusy('save')
    const response = await saveWebhook(draft)
    setBusy(null)
    if (!response.success) { toast.error(response.error); return }
    setRows((list) => (draft.id ? list.map((r) => (r.id === draft.id ? response.data : r)) : [...list, response.data]))
    setDraft(null)
    toast.success('Conexión guardada. Probala con "Enviar prueba".')
  }

  async function test(row: WebhookRow) {
    setBusy(row.id)
    const response = await testWebhook(row.id)
    setBusy(null)
    if (!response.success) { toast.error(response.error); return }
    if (response.data.row) setRows((list) => list.map((r) => (r.id === row.id ? response.data.row! : r)))
    if (response.data.ok) toast.success(`Prueba enviada: el servicio respondió ${response.data.status}.`)
    else toast.error(response.data.error || 'No se pudo enviar la prueba.')
  }

  async function remove(row: WebhookRow) {
    if (!window.confirm(`¿Borrar la conexión "${row.name}"? Deja de recibir avisos.`)) return
    setBusy(row.id)
    const response = await deleteWebhook(row.id)
    setBusy(null)
    if (!response.success) { toast.error(response.error); return }
    setRows((list) => list.filter((r) => r.id !== row.id))
  }

  return (
    <div className="max-w-4xl space-y-8">
      <Notice>
        Cuando entra una consulta o llega alguien a la agencia, el sistema le avisa en el momento a los servicios que conectes acá:
        un espacio de <b>Google Chat</b>, una planilla de <b>Google Sheets</b>, un canal de <b>Microsoft Teams</b>, un flujo de
        <b> Power Automate</b> (Excel, Outlook, Dynamics), Zapier, Make, n8n o un sistema propio.
      </Notice>

      <DeskSection
        title="Conexiones"
        count={rows.length}
        actions={!draft && <Pill onClick={() => setDraft({ ...EMPTY_DRAFT })}><Plus /> Nueva conexión</Pill>}
      >
        {draft && (
          <div className="mb-6 grid gap-4 rounded-md border bg-card p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="wh-preset">Servicio</Label>
                <select id="wh-preset" className={SELECT_CLASS} value={draft.preset} onChange={(e) => setDraft({ ...draft, preset: e.target.value })}>
                  {['Google', 'Microsoft', 'Otros'].map((group) => (
                    <optgroup key={group} label={group}>
                      {WEBHOOK_PRESETS.filter((p) => p.group === group).map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="wh-name">Nombre</Label>
                <Input id="wh-name" placeholder="Ej.: Chat de vendedores" value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </div>
            </div>
            {preset && <p className="text-[13px] text-muted-foreground">{preset.hint}</p>}
            <div className="grid gap-1.5">
              <Label htmlFor="wh-url">Dirección del webhook (https)</Label>
              <Input id="wh-url" placeholder="https://…" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} className="font-mono text-[13px]" />
            </div>
            <fieldset className="grid gap-2">
              <legend className="mb-1 text-sm font-medium">Avisar cuando…</legend>
              {WEBHOOK_EVENTS.map((event) => (
                <label key={event.value} className="flex cursor-pointer items-start gap-3 text-[14px]">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={draft.events.includes(event.value)}
                    onChange={(e) => setDraft({ ...draft, events: e.target.checked ? [...draft.events, event.value] : draft.events.filter((v) => v !== event.value) })}
                  />
                  <span><span className="font-medium">{event.label}</span> <span className="text-muted-foreground">· {event.hint}</span></span>
                </label>
              ))}
            </fieldset>
            <label className="flex items-center gap-3 text-[14px]">
              <Switch checked={draft.active} onCheckedChange={(v) => setDraft({ ...draft, active: v })} aria-label="Activa" /> Activa
            </label>
            <div className="flex flex-wrap gap-2">
              <Pill variant="primary" onClick={() => void save()} disabled={busy === 'save'}>{busy === 'save' ? 'Guardando…' : 'Guardar conexión'}</Pill>
              <Pill variant="plain" onClick={() => setDraft(null)}>Cancelar</Pill>
            </div>
          </div>
        )}

        {rows.length === 0 && !draft && <p className="text-[14px] text-muted-foreground">Todavía no hay conexiones. Tocá “Nueva conexión”.</p>}
        <div className="grid gap-3">
          {rows.map((row) => {
            const info = WEBHOOK_PRESETS.find((p) => p.value === row.preset)
            const tone = !row.active ? 'idle' : !row.lastDeliveredAt ? 'info' : row.lastError ? 'bad' : 'ok'
            const statusText = !row.active ? 'Pausada' : !row.lastDeliveredAt ? 'Sin envíos todavía' : row.lastError ? 'Falló el último envío' : 'Funcionando'
            return (
              <div key={row.id} className="rounded-md border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[15px] font-semibold"><Webhook className="size-4" /> {row.name}</div>
                    <div className="text-[13px] text-muted-foreground">{info?.label ?? row.preset}</div>
                  </div>
                  <Status tone={tone}>{statusText}</Status>
                </div>
                <Facts
                  className="mt-3"
                  items={[
                    { label: 'Dirección', value: row.url.length > 70 ? `${row.url.slice(0, 67)}…` : row.url, mono: true },
                    { label: 'Eventos', value: (row.events ?? []).map((e) => WEBHOOK_EVENTS.find((x) => x.value === e)?.label ?? e).join(' · ') || '—' },
                    { label: 'Último envío', value: row.lastDeliveredAt ? `${when(row.lastDeliveredAt)} · ${row.lastStatus || 'sin respuesta'}` : '—' },
                    row.lastError ? { label: 'Último error', value: row.lastError } : null,
                    (row.preset === 'generic' || row.preset === 'power-automate' || row.preset === 'n8n' || row.preset === 'make' || row.preset === 'zapier' || row.preset === 'google-apps-script') && row.secret
                      ? { label: 'Secreto de firma', value: <button type="button" className="inline-flex items-center gap-1 font-mono text-[12px] underline-offset-2 hover:underline" onClick={() => copy(row.secret!, 'Secreto')}>{row.secret.slice(0, 12)}… <Copy className="size-3" /></button> }
                      : null,
                  ]}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Pill size="sm" onClick={() => void test(row)} disabled={busy === row.id}><Send /> {busy === row.id ? 'Enviando…' : 'Enviar prueba'}</Pill>
                  <Pill size="sm" variant="plain" onClick={() => setDraft({ id: row.id, name: row.name, preset: row.preset, url: row.url, events: row.events ?? [], active: row.active })}>Editar</Pill>
                  <Pill size="sm" variant="plain" onClick={() => void remove(row)} disabled={busy === row.id}><Trash2 /> Borrar</Pill>
                </div>
              </div>
            )
          })}
        </div>
      </DeskSection>

      <DeskSection title="Cómo se conecta Google Sheets">
        <div className="space-y-2 text-[14px]">
          <p>En la planilla: <b>Extensiones → Apps Script</b>, pegá este código, y <b>Implementar → Nueva implementación → Aplicación web</b> (acceso: cualquier persona). Copiá la URL y creá una conexión “Google Sheets / Apps Script”.</p>
          <pre className="overflow-x-auto rounded-md border bg-muted/40 p-3 text-[12px] leading-relaxed">{`function doPost(e) {
  var body = JSON.parse(e.postData.contents);
  var d = body.data || {};
  SpreadsheetApp.getActiveSheet().appendRow([
    body.createdAt, body.event, body.summary,
    d.firstName || d.name || '', d.lastName || '', d.phone || '', d.email || '',
    d.reasonLabel || d.sourceLabel || '', d.ticketCode || ''
  ]);
  return ContentService.createTextOutput('ok');
}`}</pre>
        </div>
      </DeskSection>

      <DeskSection title="Para sistemas propios">
        <div className="space-y-2 text-[14px] text-muted-foreground">
          <p>Cada aviso es un <Code>POST</Code> JSON con <Code>{'{ id, event, createdAt, summary, data }'}</Code> y los encabezados <Code>X-Webhook-Event</Code> y <Code>X-Webhook-Signature: t=…,v1=…</Code>.</p>
          <p>Para verificar que viene de acá: calculá HMAC-SHA256 de <Code>{'"<t>.<cuerpo>"'}</Code> con el secreto de la conexión y comparalo con <Code>v1</Code>.</p>
          <p>Cada aviso se manda una sola vez, en el momento. Si el servicio no responde queda anotado el error acá; podés pedir lo que falte por la API.</p>
        </div>
      </DeskSection>
    </div>
  )
}

// ── API ───────────────────────────────────────────────────────────────────────

function ApiSection({ origin, apiKeys }: { origin: string; apiKeys: ApiKeyRow[] }) {
  const docs = `${origin}/api/v1/openapi.json`
  const active = apiKeys.filter((k) => k.status === 'active')
  return (
    <div className="max-w-4xl space-y-8">
      <Notice>
        Con la API, cualquier sistema (una app propia, un ERP, Power Automate, n8n, Make, un asistente de IA como ChatGPT, Gemini o Claude)
        puede leer el inventario, cargar consultas en el CRM y ver las visitas del tótem.
      </Notice>
      <DeskSection title="Dirección y documentación">
        <Facts
          items={[
            { label: 'Dirección base', value: <button type="button" className="inline-flex items-center gap-1 underline-offset-2 hover:underline" onClick={() => copy(`${origin}/api/v1`, 'Dirección')}>{origin}/api/v1 <Copy className="size-3" /></button>, mono: true },
            { label: 'Documentación (OpenAPI)', value: <a className="inline-flex items-center gap-1 underline underline-offset-2" href={docs} target="_blank" rel="noreferrer">{docs} <ExternalLink className="size-3" /></a>, mono: true },
            { label: 'Autenticación', value: 'Authorization: Bearer of_…', mono: true },
          ]}
        />
        <p className="mt-3 text-[13px] text-muted-foreground">El archivo OpenAPI se puede importar en Postman, en un conector personalizado de Power Automate, en acciones de un GPT de ChatGPT o como herramientas de Gemini/Claude.</p>
      </DeskSection>

      <DeskSection title="Claves de API" count={apiKeys.length} actions={<Pill asChild><Link href={`${basePath}/platform/api-keys`}><KeyRound /> Crear o revocar claves</Link></Pill>}>
        {apiKeys.length === 0
          ? <p className="text-[14px] text-muted-foreground">Todavía no hay claves. Creá una con solo los permisos que necesita cada servicio (por ejemplo, “Ver inventario” para publicar autos en otro sitio).</p>
          : (
            <Facts items={apiKeys.map((k) => ({ label: <span className="flex items-center gap-2">{k.name} <Status tone={k.status === 'active' ? 'ok' : 'idle'}>{k.status === 'active' ? 'Activa' : k.status === 'revoked' ? 'Revocada' : 'Pausada'}</Status></span>, value: `${(k.scopes ?? []).join(', ') || 'sin permisos'} · último uso ${when(k.lastUsedAt)}` }))} />
          )}
        {active.length > 0 && <p className="mt-2 text-[13px] text-muted-foreground">{active.length} activa{active.length === 1 ? '' : 's'}.</p>}
      </DeskSection>

      <DeskSection title="Ejemplos">
        <div className="space-y-3">
          <p className="text-[14px]">Autos disponibles (permiso “Ver inventario”):</p>
          <pre className="overflow-x-auto rounded-md border bg-muted/40 p-3 text-[12px]">{`curl ${origin}/api/v1/vehicles?status=available \\
  -H "Authorization: Bearer of_TU_CLAVE"`}</pre>
          <p className="text-[14px]">Cargar una consulta en el CRM (permiso “Consultas y clientes”):</p>
          <pre className="overflow-x-auto rounded-md border bg-muted/40 p-3 text-[12px]">{`curl -X POST ${origin}/api/v1/leads \\
  -H "Authorization: Bearer of_TU_CLAVE" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: formulario-123" \\
  -d '{"firstName":"Ana","lastName":"Pérez","phone":"1122334455","source":"social","notes":"Consulta desde Instagram"}'`}</pre>
        </div>
      </DeskSection>
    </div>
  )
}

// ── Inteligencia artificial ───────────────────────────────────────────────────

function AiSection({ initial, envFallbackModel }: { initial: AiSettings; envFallbackModel: string | null }) {
  const [form, setForm] = useState(initial)
  const [saved, setSaved] = useState(initial)
  const [apiKey, setApiKey] = useState('')
  const [busy, setBusy] = useState<'save' | 'test' | null>(null)
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null)
  const preset = aiPreset(form.provider)

  function choose(value: string) {
    const next = aiPreset(value)
    setForm((f) => ({ ...f, provider: next.value, baseURL: next.baseURL, model: next.model }))
    setTestResult(null)
  }

  async function save(clearKey = false) {
    setBusy('save')
    const response = await saveAiSettings({ ...form, apiKey, clearKey })
    setBusy(null)
    if (!response.success) { toast.error(response.error); return }
    const next = { ...form, ...response.data }
    setForm(next)
    setSaved(next)
    setApiKey('')
    toast.success(next.active ? `El asistente ahora usa ${aiPreset(next.provider).label}.` : 'Guardado. El proveedor está desactivado.')
  }

  async function test() {
    setBusy('test')
    setTestResult(null)
    const response = await testAiSettings({ ...form, apiKey })
    setBusy(null)
    setTestResult(response.success ? { ok: true, text: `Conectado. Respondió: “${response.data.reply || 'ok'}”` } : { ok: false, text: response.error })
  }

  const inUse = saved.active
    ? `${aiPreset(saved.provider).label} · ${saved.model}`
    : envFallbackModel ? `OpenRouter (configurado en el servidor) · ${envFallbackModel}` : 'Ninguno: el asistente está apagado'

  return (
    <div className="max-w-3xl space-y-8">
      <Notice tone={saved.active || envFallbackModel ? 'ok' : 'warn'}>
        <span className="inline-flex items-center gap-1.5"><Bot className="size-4" /> Asistente del panel: <b>{inUse}</b></span>
      </Notice>

      <DeskSection title="Proveedor">
        <div className="grid gap-4 rounded-md border bg-card p-4">
          <div className="grid gap-1.5">
            <Label htmlFor="ai-provider">Servicio de inteligencia artificial</Label>
            <select id="ai-provider" className={SELECT_CLASS} value={form.provider} onChange={(e) => choose(e.target.value)}>
              {AI_PROVIDER_PRESETS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
            <p className="text-[13px] text-muted-foreground">{preset.hint}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="ai-model">Modelo</Label>
              <Input id="ai-model" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} className="font-mono text-[13px]" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ai-tokens">Máximo de tokens por respuesta</Label>
              <Input id="ai-tokens" type="number" min={100} max={200000} value={form.maxTokens} onChange={(e) => setForm({ ...form, maxTokens: Number(e.target.value) })} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ai-url">Dirección de la API (compatible con OpenAI)</Label>
            <Input id="ai-url" value={form.baseURL} onChange={(e) => setForm({ ...form, baseURL: e.target.value })} className="font-mono text-[13px]" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ai-key">Clave de API {preset.needsKey ? '' : '(opcional)'}</Label>
            <Input id="ai-key" type="password" autoComplete="off" placeholder={saved.apiKeyPreview ? `Guardada: ${saved.apiKeyPreview} — escribí una nueva para reemplazarla` : 'Pegá la clave'} value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
            <p className="text-[12px] text-muted-foreground">Se guarda cifrada y no se vuelve a mostrar.</p>
          </div>
          <label className="flex items-center gap-3 text-[14px]">
            <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} aria-label="Usar este proveedor" /> Usar este proveedor para el asistente del panel
          </label>
          {testResult && <Notice tone={testResult.ok ? 'ok' : 'bad'}>{testResult.text}</Notice>}
          <div className="flex flex-wrap gap-2">
            <Pill variant="primary" onClick={() => void save()} disabled={busy !== null}>{busy === 'save' ? 'Guardando…' : 'Guardar'}</Pill>
            <Pill onClick={() => void test()} disabled={busy !== null}>{busy === 'test' ? 'Probando…' : 'Probar conexión'}</Pill>
            {saved.apiKeyPreview && <Pill variant="plain" onClick={() => void save(true)} disabled={busy !== null}>Borrar clave guardada</Pill>}
          </div>
        </div>
      </DeskSection>

      <DeskSection title="Cualquier proveedor">
        <p className="text-[14px] text-muted-foreground">
          Funciona con cualquier servicio que tenga la API de chat compatible con OpenAI (casi todos: OpenAI, Anthropic, Google Gemini, Azure,
          Mistral, Groq, DeepSeek, xAI, OpenRouter, Ollama, LM Studio, vLLM…). Para uno que no está en la lista, elegí “Personalizado” y
          completá la dirección y el modelo. Al revés, para que una IA externa use los datos de la concesionaria, dale una clave de la pestaña API
          y el archivo OpenAPI.
        </p>
      </DeskSection>
    </div>
  )
}
