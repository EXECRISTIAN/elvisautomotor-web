import { createHash } from 'node:crypto'

import { permissions } from '../access'
import { openSecret } from '../../ai/secretBox'
import { aiShortText, resolveSharedAiProvider } from '../../ai/resolveProvider'
import { resolveTts, synthesizeSpeech } from '../../ai/tts'
import { DEFAULT_SCREEN_FALLBACK, renderAnnouncement, SAMPLE_ANNOUNCE_VARS, spokenCode, type AnnounceVars } from '../../totem/announce'
import { publicBoardName, TOTEM_DEFAULTS, TOTEM_REASONS } from '../../totem/options'
import { buildRouteInsights } from '../../totem/routes'
import { emitTotemVisitUpdated } from '../../webhooks/events'
import { loadTotemRow } from './totem'

// Llamados del tótem: a qué lugar se llama a cada cliente, el recorrido de la visita (para aprender
// el siguiente paso típico) y la frase y el audio del anuncio. Todo se resuelve en el momento del
// llamado: sin tareas programadas ni colas.

type Row = Record<string, any> | null

export function totemSetting<K extends keyof typeof TOTEM_DEFAULTS>(row: Row, field: K): (typeof TOTEM_DEFAULTS)[K] {
  const value = row?.[field]
  return (value !== null && value !== undefined && value !== '' ? value : TOTEM_DEFAULTS[field]) as (typeof TOTEM_DEFAULTS)[K]
}

function reasonLabel(reason: string) {
  return (TOTEM_REASONS.find((r) => r.key === reason)?.label ?? '').replace(/ /g, ' ')
}

const hash = (...parts: unknown[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')

/** Datos para armar la frase (pantalla y voz). Respeta lo que se permite mostrar en público. */
export function announceVars(row: Row, visit: any): { screen: AnnounceVars; voice: AnnounceVars } {
  const locationsOn = Boolean(totemSetting(row, 'locationsEnabled'))
  const location = locationsOn ? visit.location : null
  const directions = location && location.showDirections && totemSetting(row, 'showDirections') ? String(location.directions || '').trim() : ''
  const code = visit.ticketCode || String(visit.turnNumber ?? '')
  const screen: AnnounceVars = {
    codigo: code,
    nombre: totemSetting(row, 'boardShowNames') ? publicBoardName(visit.name || '', String(row?.boardSurname || 'initial')) : '',
    asesor: totemSetting(row, 'boardShowAdvisor') ? String(visit.attendedBy?.name || '').split(' ')[0] : '',
    lugar: location?.name || '',
    indicaciones: directions,
    motivo: reasonLabel(visit.reason),
  }
  return { screen, voice: { ...screen, codigo: spokenCode(code) } }
}

export function screenText(row: Row, vars: AnnounceVars) {
  return renderAnnouncement(String(totemSetting(row, 'screenTemplate')), vars) || DEFAULT_SCREEN_FALLBACK
}

// ---------------------------------------------------------------------------------------------
// Frase y audio del anuncio (con caché: misma frase → mismo audio; frase nueva → audio nuevo).

async function cachedClip(prisma: any, key: string) {
  const clip = await prisma.totemVoiceClip.findUnique({ where: { key } }).catch(() => null)
  if (clip) await prisma.totemVoiceClip.update({ where: { key }, data: { uses: { increment: 1 } } }).catch(() => {})
  return clip
}

async function saveClip(prisma: any, data: Record<string, unknown>) {
  await prisma.totemVoiceClip.upsert({ where: { key: data.key }, create: { ...data, uses: 1 }, update: {} }).catch(() => {})
  // Limpieza en el momento (sin tareas programadas): audios sin usar hace más de 60 días.
  if (data.kind === 'audio') {
    await prisma.totemVoiceClip.deleteMany({ where: { kind: 'audio', updatedAt: { lt: new Date(Date.now() - 60 * 86_400_000) } } }).catch(() => {})
  }
}

/**
 * La IA escribe una plantilla (con {codigo} y {nombre}) para la situación: lugar, cómo llegar,
 * asesor y motivo. Se guarda, así la misma situación siempre dice lo mismo y el audio se reutiliza.
 */
async function aiVoiceTemplate(context: any, row: Row, vars: AnnounceVars) {
  const provider = await resolveSharedAiProvider(context)
  if (!provider) throw new Error('No hay un proveedor de IA configurado (Panel → Integraciones → IA).')
  const instructions = String(row?.voiceAiInstructions || '').trim()
  const situation = {
    lugar: vars.lugar || '',
    indicaciones: vars.indicaciones || '',
    asesor: vars.asesor || '',
    motivo: vars.motivo || '',
    conNombre: Boolean(vars.nombre),
  }
  const key = hash('text', provider.provider, provider.model, instructions, situation)
  const prisma = context.sudo().prisma
  const cached = await cachedClip(prisma, key)
  if (cached?.text) return String(cached.text)

  const reply = await aiShortText(provider, [
    {
      role: 'system',
      content: [
        'Escribís el anuncio que se dice en voz alta en la sala de espera de una concesionaria de autos en Argentina, cuando se llama a un cliente.',
        'Español rioplatense (voseo), amable y claro. Máximo dos oraciones cortas. Sin emojis ni comillas.',
        'Escribí literalmente {codigo} donde va el código de turno.',
        situation.conNombre ? 'Escribí literalmente {nombre} donde va el nombre del cliente.' : 'No uses nombres de clientes.',
        'Decí a dónde tiene que ir y, si hay indicaciones, explicá cómo llegar con esas palabras. No inventes lugares ni datos.',
        'Respondé solo con la frase.',
        instructions ? `Indicaciones del dueño: ${instructions}` : '',
      ].filter(Boolean).join('\n'),
    },
    { role: 'user', content: JSON.stringify(situation) },
  ])
  const template = reply.replace(/^["'«“]+|["'»”]+$/g, '').replace(/\s+/g, ' ').trim().slice(0, 400)
  if (!template.includes('{codigo}')) throw new Error('La IA no incluyó el código de turno en la frase.')
  await saveClip(prisma, { key, kind: 'text', text: template, provider: `${provider.provider}:${provider.model}`, mime: '' })
  return template
}

async function ttsFor(context: any, row: Row, overrides: Record<string, any> = {}) {
  const prisma = context.sudo().prisma
  const stored = await prisma.totemConfig.findFirst({ select: { ttsKeySealed: true } }).catch(() => null)
  const pick = (field: string) => String(overrides[field] ?? row?.[field] ?? '')
  const shared = await resolveSharedAiProvider(context)
  return resolveTts({
    provider: pick('ttsProvider') || TOTEM_DEFAULTS.ttsProvider,
    baseURL: pick('ttsBaseURL'),
    model: pick('ttsModel'),
    voice: pick('ttsVoice'),
    region: pick('ttsRegion'),
    apiKey: String(overrides.ttsKey || '') || openSecret(stored?.ttsKeySealed),
  }, shared)
}

/** Devuelve la clave del audio (creándolo solo si esa frase todavía no tiene audio). */
async function audioFor(context: any, row: Row, text: string, overrides: Record<string, any> = {}) {
  const tts = await ttsFor(context, row, overrides)
  if ('error' in tts) throw new Error(tts.error)
  const key = hash('audio', tts.provider, tts.baseURL, tts.model, tts.voice, tts.region, text)
  const prisma = context.sudo().prisma
  if (await cachedClip(prisma, key)) return key
  const { audio, mime } = await synthesizeSpeech(tts, text)
  await saveClip(prisma, { key, kind: 'audio', text, mime, provider: `${tts.provider}:${tts.model || ''}:${tts.voice}`, audioBase64: audio.toString('base64') })
  return key
}

/** Arma lo que se dice en el llamado. Si la IA falla, usa la plantilla y avisa el motivo. */
export async function buildAnnouncement(context: any, row: Row, vars: AnnounceVars, overrides: Record<string, any> = {}) {
  const cfg = { ...(row ?? {}), ...overrides }
  const voiceMode = String(totemSetting(cfg, 'voiceMode'))
  const warnings: string[] = []
  if (voiceMode === 'off') return { text: '', audioKey: '', warnings }
  let text = ''
  if (totemSetting(cfg, 'voiceTextMode') === 'ai') {
    try {
      text = renderAnnouncement(await aiVoiceTemplate(context, cfg, vars), vars)
    } catch (error) {
      warnings.push(error instanceof Error ? error.message : 'La IA no respondió.')
    }
  }
  if (!text) text = renderAnnouncement(String(totemSetting(cfg, 'voiceTemplate')), vars)
  let audioKey = ''
  if (voiceMode === 'ai' && text) {
    try {
      audioKey = await audioFor(context, cfg, text, overrides)
    } catch (error) {
      warnings.push(error instanceof Error ? error.message : 'No se pudo crear el audio.')
    }
  }
  return { text, audioKey, warnings }
}

const VISIT_SELECT = {
  id: true, ticketCode: true, turnNumber: true, name: true, reason: true, status: true, calledAt: true, attendedAt: true, locationId: true,
  attendedBy: { select: { id: true, name: true } },
  location: { select: { id: true, name: true, directions: true, showDirections: true } },
}

async function prepareAnnouncement(context: any, row: Row, visitId: string) {
  const prisma = context.sudo().prisma
  const visit = await prisma.totemVisit.findUnique({ where: { id: visitId }, select: VISIT_SELECT })
  if (!visit || !totemSetting(row, 'boardSound')) return
  const { voice } = announceVars(row, visit)
  const { text, audioKey } = await buildAnnouncement(context, row, voice)
  await prisma.totemVisit.update({ where: { id: visitId }, data: { announcementText: text, announcementAudioKey: audioKey } })
}

// ---------------------------------------------------------------------------------------------
// Llamar, volver a llamar, pasar a otro lugar, terminar.

const ACTIONS = new Set(['call', 'recall', 'transfer', 'done', 'left', 'requeue'])

function requireDesk(context: any) {
  if (!context.session || !permissions.canAccessLeads({ session: context.session })) throw new Error('No tenés permiso para atender visitas.')
}

async function sessionUserId(context: any) {
  const id = context.session?.itemId
  if (!id) return null
  const user = await context.sudo().prisma.user.findUnique({ where: { id: String(id) }, select: { id: true } }).catch(() => null)
  return user?.id ?? null
}

/** Lugar del usuario: el primer lugar activo donde figura como que atiende. */
async function myLocationId(prisma: any, userId: string | null) {
  if (!userId) return null
  const place = await prisma.totemLocation.findFirst({ where: { active: true, staff: { some: { id: userId } } }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], select: { id: true } })
  return place?.id ?? null
}

async function activeLocation(prisma: any, id: unknown) {
  if (!id) return null
  return prisma.totemLocation.findFirst({ where: { id: String(id), active: true }, select: { id: true, name: true } })
}

export async function totemCall(_root: unknown, { data }: { data: { visitId: string; action: string; locationId?: string | null } }, context: any) {
  requireDesk(context)
  const action = String(data.action || '')
  if (!ACTIONS.has(action)) throw new Error('Acción no válida.')
  const prisma = context.sudo().prisma
  const row = await loadTotemRow(context)
  const visit = await prisma.totemVisit.findUnique({ where: { id: String(data.visitId) }, select: VISIT_SELECT })
  if (!visit) throw new Error('No se encontró la visita.')
  const userId = await sessionUserId(context)
  const locationsOn = Boolean(totemSetting(row, 'locationsEnabled'))
  const now = new Date()

  const openStep = await prisma.totemVisitStep.findFirst({ where: { visitId: visit.id, outcome: 'open' }, orderBy: { calledAt: 'desc' } })
  const closeStep = async (outcome: string) => {
    if (openStep) await prisma.totemVisitStep.update({ where: { id: openStep.id }, data: { outcome, finishedAt: now } })
  }

  let update: Record<string, unknown> = {}
  let announce = false

  if (action === 'call') {
    // Lugar: el elegido, o al que lo mandaron, o el de quien llama.
    const location = locationsOn
      ? (await activeLocation(prisma, data.locationId)) ?? (await activeLocation(prisma, visit.locationId)) ?? (await activeLocation(prisma, await myLocationId(prisma, userId)))
      : null
    const samePlace = openStep && (openStep.locationId ?? null) === (location?.id ?? null)
    if (!samePlace) {
      await closeStep('next')
      await prisma.totemVisitStep.create({
        data: {
          visit: { connect: { id: visit.id } },
          ...(location ? { location: { connect: { id: location.id } } } : {}),
          locationName: location?.name ?? '',
          reason: visit.reason,
          ...(userId ? { calledBy: { connect: { id: userId } } } : {}),
          calledAt: now,
          outcome: 'open',
        },
      })
    }
    update = {
      status: 'attending',
      calledAt: now,
      attendedAt: now,
      ...(userId ? { attendedBy: { connect: { id: userId } } } : {}),
      location: location ? { connect: { id: location.id } } : visit.locationId ? { disconnect: true } : undefined,
    }
    announce = true
  } else if (action === 'recall') {
    if (visit.status !== 'attending') throw new Error('Solo se puede volver a llamar a quien está siendo atendido.')
    update = { calledAt: now }
    announce = true
  } else if (action === 'transfer') {
    // Terminó en este punto: queda esperando hasta que lo llamen del siguiente.
    const target = await activeLocation(prisma, data.locationId)
    if (data.locationId && !target) throw new Error('Ese lugar no existe o está desactivado.')
    await closeStep('next')
    update = {
      status: 'waiting',
      calledAt: null,
      attendedAt: null,
      attendedBy: visit.attendedBy ? { disconnect: true } : undefined,
      location: target ? { connect: { id: target.id } } : visit.locationId ? { disconnect: true } : undefined,
    }
  } else if (action === 'done') {
    await closeStep('done')
    update = {
      status: 'done',
      attendedAt: visit.attendedAt ?? now,
      ...(visit.calledAt ? {} : { calledAt: now }),
      ...(!visit.attendedBy && userId ? { attendedBy: { connect: { id: userId } } } : {}),
    }
  } else if (action === 'left') {
    await closeStep('left')
    update = { status: 'left' }
  } else if (action === 'requeue') {
    await closeStep('requeue')
    update = { status: 'waiting', calledAt: null, attendedAt: null, attendedBy: visit.attendedBy ? { disconnect: true } : undefined }
  }

  for (const key of Object.keys(update)) if (update[key] === undefined) delete update[key]
  await prisma.totemVisit.update({ where: { id: visit.id }, data: update })

  if (announce) {
    // Se espera un rato el audio para que la TV lo tenga al anunciar; si tarda más, sigue igual.
    const ready = prepareAnnouncement(context, row, visit.id).catch((error) => console.error('Totem announcement:', error instanceof Error ? error.message : error))
    await Promise.race([ready, new Promise((resolve) => setTimeout(resolve, 15_000))])
  }
  if (update.status && update.status !== visit.status) await emitTotemVisitUpdated(context, visit.id).catch(() => {})
  else if (action === 'transfer' || action === 'call') await emitTotemVisitUpdated(context, visit.id).catch(() => {})

  return context.db.TotemVisit.findOne({ where: { id: visit.id } })
}

/** Elegir mi lugar (o ninguno). Cada usuario queda en un solo lugar. */
export async function setMyTotemLocation(_root: unknown, { locationId }: { locationId?: string | null }, context: any) {
  requireDesk(context)
  const userId = await sessionUserId(context)
  if (!userId) throw new Error('Iniciá sesión con tu usuario.')
  const prisma = context.sudo().prisma
  const target = locationId ? await activeLocation(prisma, locationId) : null
  if (locationId && !target) throw new Error('Ese lugar no existe o está desactivado.')
  const current = await prisma.totemLocation.findMany({ where: { staff: { some: { id: userId } } }, select: { id: true } })
  for (const place of current) {
    if (place.id !== target?.id) await prisma.totemLocation.update({ where: { id: place.id }, data: { staff: { disconnect: { id: userId } } } })
  }
  if (target && !current.some((p: any) => p.id === target.id)) await prisma.totemLocation.update({ where: { id: target.id }, data: { staff: { connect: { id: userId } } } })
  return target?.id ?? null
}

/** Recorridos aprendidos de los últimos 120 días (por lugar, según el motivo de la visita). */
export async function totemRouteInsights(_root: unknown, _args: unknown, context: any) {
  requireDesk(context)
  const row = await loadTotemRow(context)
  if (!totemSetting(row, 'learnRoutes')) return null
  const steps = await context.sudo().prisma.totemVisitStep.findMany({
    where: { calledAt: { gte: new Date(Date.now() - 120 * 86_400_000) }, NOT: { locationId: null } },
    orderBy: { calledAt: 'asc' },
    take: 20_000,
    select: { visitId: true, locationId: true, reason: true, outcome: true },
  })
  const byVisit = new Map<string, { reason: string; steps: string[]; finished: boolean }>()
  for (const step of steps as Array<{ visitId: string; locationId: string; reason: string; outcome: string | null }>) {
    const entry = byVisit.get(step.visitId) ?? { reason: step.reason, steps: [], finished: false }
    entry.steps.push(step.locationId)
    entry.finished = step.outcome === 'done'
    byVisit.set(step.visitId, entry)
  }
  return buildRouteInsights([...byVisit.values()])
}

/** "Probar anuncio" en el panel: con lo que está en el formulario (aunque no esté guardado). */
export async function previewTotemAnnouncement(_root: unknown, { data }: { data: Record<string, any> }, context: any) {
  if (!context.session || !permissions.canManageSettings({ session: context.session })) throw new Error('No tenés permiso.')
  const row = await loadTotemRow(context)
  const allowed = ['screenTemplate', 'voiceTemplate', 'voiceMode', 'voiceTextMode', 'voiceAiInstructions', 'ttsProvider', 'ttsBaseURL', 'ttsModel', 'ttsVoice', 'ttsRegion', 'ttsKey', 'showDirections', 'boardShowNames', 'boardSurname', 'boardShowAdvisor']
  const overrides = Object.fromEntries(Object.entries(data ?? {}).filter(([k, v]) => allowed.includes(k) && v !== null && v !== undefined))
  const cfg = { ...(row ?? {}), ...overrides }
  const prisma = context.sudo().prisma
  const location = data?.locationId
    ? await prisma.totemLocation.findUnique({ where: { id: String(data.locationId) }, select: { name: true, directions: true, showDirections: true } })
    : await prisma.totemLocation.findFirst({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], select: { name: true, directions: true, showDirections: true } })
  const sample = {
    ticketCode: SAMPLE_ANNOUNCE_VARS.codigo,
    name: 'Marta Gómez',
    reason: 'plan-canje',
    attendedBy: { name: SAMPLE_ANNOUNCE_VARS.asesor },
    location: location ?? { name: SAMPLE_ANNOUNCE_VARS.lugar, directions: SAMPLE_ANNOUNCE_VARS.indicaciones, showDirections: true },
  }
  const { screen, voice } = announceVars(cfg, sample)
  const result = await buildAnnouncement(context, cfg, voice, overrides)
  return {
    screenText: screenText(cfg, screen),
    voiceText: result.text,
    audioUrl: result.audioKey ? `/api/totem/audio/${result.audioKey}` : null,
    warnings: result.warnings,
  }
}
