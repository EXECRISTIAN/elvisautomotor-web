/* eslint-disable @next/next/no-html-link-for-pages -- la muestra estática navega con recarga completa */
import { Crown } from '@/features/club/Crown'
import { ClubAccess } from '@/features/club/LocalClub'
import { site } from '@/features/site'

// Entrada al Club en la muestra sin servidor: cuenta → pago (simulado) → contenido.
export default function ClubAcceso() {
  return (
    <section className="club-page club-club">
      <a href="/club" className="club-back">← Volver al Club</a>
      <Crown className="club-crown" />
      <p className="club-kicker">Entrar al Club</p>
      <h1><em>{site.apps.clubName}</em></h1>
      <ClubAccess />
    </section>
  )
}
