import type { Metadata } from 'next'

import { getTotemBoard } from '@/features/totem/actions'
import { TotemBoardScreen } from '@/features/totem/TotemBoardScreen'
import { TOTEM_DEFAULTS } from '@/features/totem/options'
import { site } from '@/features/site'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: `Turnos · ${site.brand.name}`, robots: { index: false, follow: false } }

// Pantalla de turnos para un televisor de la sala de espera (solo mirar, no se toca).
export default async function TotemBoardPage() {
  const board = await getTotemBoard()
  return (
    <TotemBoardScreen
      initialBoard={board ?? { active: true, title: TOTEM_DEFAULTS.boardTitle, sound: TOTEM_DEFAULTS.boardSound, callSound: TOTEM_DEFAULTS.callSound, callSoundUrl: '', callVolume: TOTEM_DEFAULTS.callVolume, callRepeat: TOTEM_DEFAULTS.callRepeat, voiceMode: TOTEM_DEFAULTS.voiceMode, now: new Date().toISOString(), called: [], waiting: [], waitingCount: 0 }}
    />
  )
}
