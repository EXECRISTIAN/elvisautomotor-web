/* eslint-disable @next/next/no-html-link-for-pages -- la muestra estática navega con recarga completa */
import { Crown } from '@/features/rey/Crown'
import { ClubAccess } from '@/features/rey/LocalClub'

// Entrada al Club en la muestra sin servidor: cuenta → pago (simulado) → contenido.
export default function ClubAcceso() {
  return (
    <section className="rey-page rey-club">
      <a href="/rey/club" className="rey-back">← Volver al Club</a>
      <Crown className="rey-crown" />
      <p className="rey-kicker">Entrar al Club</p>
      <h1>El Club<br /><em>de la Corona</em></h1>
      <ClubAccess />
    </section>
  )
}
