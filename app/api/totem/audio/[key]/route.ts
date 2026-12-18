import { keystoneContext } from '@/features/keystone/context'
import { disabledApiResponse } from '@/features/site'

// Audios de llamado creados por IA para la pantalla de turnos. La clave es el resumen del contenido:
// el mismo texto siempre tiene la misma dirección, así que se puede guardar en caché para siempre.
export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const disabled = disabledApiResponse(new URL(_req.url).pathname)
  if (disabled) return disabled
  const { key } = await params
  if (!/^[a-f0-9]{64}$/.test(key)) return new Response('Not found', { status: 404 })
  const clip = await keystoneContext.sudo().prisma.totemVoiceClip.findUnique({ where: { key }, select: { kind: true, mime: true, audioBase64: true } }).catch(() => null)
  if (!clip || clip.kind !== 'audio' || !clip.audioBase64) return new Response('Not found', { status: 404 })
  const audio = Buffer.from(clip.audioBase64, 'base64')
  return new Response(audio, {
    headers: {
      'Content-Type': clip.mime || 'audio/mpeg',
      'Content-Length': String(audio.length),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
