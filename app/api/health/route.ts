// Estado del servidor para monitoreo (UptimeRobot, Better Stack, balanceadores).
// Módulo integrations.healthCheck. No expone configuración ni datos.
import { NextResponse } from 'next/server'

import { disabledApiResponse } from '@/features/site'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const disabled = disabledApiResponse(new URL(request.url).pathname)
  if (disabled) return disabled
  let database: 'ok' | 'error' = 'error'
  try {
    const { keystoneContext } = await import('@/features/keystone/context')
    await Promise.race([
      keystoneContext.sudo().prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000)),
    ])
    database = 'ok'
  } catch {}
  const ok = database === 'ok'
  return NextResponse.json(
    { status: ok ? 'ok' : 'degraded', database, build: process.env.APP_BUILD || null, uptimeSeconds: Math.round(process.uptime()) },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  )
}
