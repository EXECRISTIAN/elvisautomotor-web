'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Star } from 'lucide-react'
import { WhatsAppButton } from './WhatsAppButton'

// Ficha del negocio en Google (donde están las reseñas). Ojo: su marcador no coincide con la dirección.
const GOOGLE_REVIEWS_HREF = 'https://maps.app.goo.gl/cZhhLDihrwuf5AXj6'

// OJO: reseñas de EJEMPLO (textos y nombres inventados para la demo). No son reseñas reales de Google.
// Antes de publicar el sitio, reemplazarlas por reseñas reales del perfil de Elvis en Google Maps
// (con permiso de cada autor) o quitar la sección. Mientras tanto se muestran marcadas como ejemplo.
const REVIEWS_ARE_EXAMPLES = true
const GOOGLE_SCORE = '4.9'
const REVIEWS = [
  { initials: 'MG', name: 'Martín G.', when: 'Hace 2 semanas', text: 'Excelente atención desde el primer mensaje por WhatsApp hasta la entrega. Me asesoraron con el crédito del Banco Provincia, todo clarísimo y sin vueltas. Retiré mi 0 km en el plazo acordado.' },
  { initials: 'CR', name: 'Carolina R.', when: 'Hace 1 mes', text: 'Entregué mi usado en Plan Canje y salí manejando el auto nuevo. La tasación presencial en el salón de Quilmes fue súper justa y transparente. Se nota que trabajan desde 2009 con respaldo real.' },
  { initials: 'LD', name: 'Lucas D.', when: 'Hace 1 mes', text: 'Fui sin cita a la mañana, me atendieron rapidísimo y me hicieron la consulta de crédito gratuita en el momento. Muy buena predisposición de todo el equipo de ventas.' },
  { initials: 'VS', name: 'Valeria S.', when: 'Hace 2 meses', text: 'Vendí mi auto directamente en Elvis Automotores. Resolvieron toda la documentación en el día y cobré de forma segura e inmediata. Totalmente recomendables en Zona Sur.' },
  { initials: 'FM', name: 'Fernando M.', when: 'Hace 2 meses', text: 'Destaco la honestidad: te explican todo de frente, no piden señas raras por transferencia y el trato en el salón es impecable. Volvería a comprar con ellos sin dudarlo.' },
]

const FAQ = [
  { q: '¿Cómo funciona la financiación de hasta el 100%?', a: 'Nuestra especialidad es la venta a crédito con entrega inmediata: el vehículo lo pagas mientras lo usas. Trabajamos con Banco Nación y Banco Provincia. La aprobación y el porcentaje financiado están sujetos a calificación crediticia.' },
  { q: '¿La consulta y evaluación de mi crédito tiene algún costo?', a: 'No. La consulta de tu crédito es totalmente gratuita, personalizada e inmediata en nuestro salón comercial de Andrés Baranda 2134, Quilmes.' },
  { q: '¿Puedo entregar mi auto usado como parte de pago (Plan Canje)?', a: 'Sí. A través de nuestro Plan Canje puedes entregar tu usado como parte de pago de tu próximo 0 km o usado seleccionado. También compramos tu vehículo de manera directa para que cobres tu dinero de forma ágil y segura. La tasación definitiva siempre se realiza de forma presencial en el salón.' },
  { q: '¿Necesito sacar turno para visitar el salón?', a: 'De lunes a viernes de 9 a 13 h atendemos al público sin cita previa, por orden de llegada. Por la tarde atendemos únicamente con cita asignada por un vendedor luego de precalificar tu consulta. Sábados y domingos permanecemos cerrados.' },
  { q: '¿Toman reservas o señas por transferencia bancaria?', a: 'No. Por seguridad y transparencia, en Elvis Automotores S.R.L. no tomamos reservas por transferencia. Todas las operaciones y confirmaciones se realizan de manera segura con nuestro equipo oficial.' },
  { q: '¿Qué marcas de vehículos 0 km comercializan?', a: 'Comercializamos unidades 0 km de Peugeot, Citroën, Volkswagen, Renault, Fiat, Toyota, Chevrolet, Jetour, Baic y Chery, además de una selección cuidada de usados garantizados.' },
]

function Stars({ label }: { label: string }) {
  return (
    <span className="elv-stars" role="img" aria-label={label}>
      {Array.from({ length: 5 }, (_, i) => <Star key={i} className="size-4" fill="currentColor" strokeWidth={0} aria-hidden="true" />)}
    </span>
  )
}

export function HomeReviews() {
  const viewport = useRef<HTMLDivElement>(null)
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    const el = viewport.current
    if (!el) return
    const onScroll = () => {
      const card = el.firstElementChild as HTMLElement | null
      if (!card) return
      setCurrent(Math.round(el.scrollLeft / (card.offsetWidth + 16)))
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  const goTo = (i: number) => {
    const el = viewport.current
    const card = el?.children[Math.max(0, Math.min(REVIEWS.length - 1, i))] as HTMLElement | undefined
    if (el && card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft, behavior: 'smooth' })
  }

  return (
    <section className="elv-reviews-section" id="resenas-google" aria-labelledby="reviews-title">
      <div className="sf-container">
        <div className="elv-reviews-head">
          <div>
            <p className="elv-eyebrow">Opiniones reales en Google</p>
            <h2 id="reviews-title" className="sf-display mt-2 text-[clamp(1.5rem,3vw,2.1rem)]">Lo que dicen nuestros clientes</h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="elv-google-badge">
              <span className="elv-google-g" aria-hidden="true">G</span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="elv-google-score">{GOOGLE_SCORE}</span>
                  <Stars label={`${GOOGLE_SCORE} de 5 estrellas`} />
                </div>
                <p className="text-[0.75rem]" style={{ color: 'var(--sf-ink-3)' }}>Reseñas verificadas en Google Maps</p>
              </div>
            </div>
            <div className="elv-reviews-controls">
              <button type="button" className="elv-carousel-btn" onClick={() => goTo(current - 1)} aria-label="Reseña anterior"><ChevronLeft className="size-5" aria-hidden="true" /></button>
              <button type="button" className="elv-carousel-btn" onClick={() => goTo(current + 1)} aria-label="Reseña siguiente"><ChevronRight className="size-5" aria-hidden="true" /></button>
            </div>
          </div>
        </div>

        {REVIEWS_ARE_EXAMPLES && (
          <p className="elv-demo-note">Reseñas de ejemplo para la demo: reemplazar por reseñas reales de Google antes de publicar.</p>
        )}

        <div ref={viewport} className="elv-reviews-viewport" role="region" aria-label="Carrusel de reseñas de Google" tabIndex={0}>
          {REVIEWS.map((r) => (
            <article key={r.name} className="elv-review-card">
              <div>
                <Stars label="5 de 5 estrellas" />
                <p className="elv-review-text mt-3">“{r.text}”</p>
              </div>
              <div className="elv-review-author">
                <span className="elv-review-avatar" aria-hidden="true">{r.initials}</span>
                <div>
                  <p className="elv-review-name">{r.name}</p>
                  <p className="elv-review-meta">{r.when} · Reseña en Google</p>
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="elv-reviews-footer">
          <div className="elv-reviews-dots" aria-label="Paginación de reseñas">
            {REVIEWS.map((r, i) => (
              <button key={r.name} type="button" className="elv-reviews-dot" onClick={() => goTo(i)} aria-label={`Ir a la reseña ${i + 1}`} aria-current={i === current || undefined} />
            ))}
          </div>
          <a href={GOOGLE_REVIEWS_HREF} target="_blank" rel="noopener noreferrer" className="sf-btn sf-btn-outline sf-btn-sm">Ver todas las reseñas en Google</a>
        </div>
      </div>
    </section>
  )
}

export function HomeFaq() {
  return (
    <section className="elv-faq-section" id="preguntas-frecuentes" aria-labelledby="faq-title">
      <div className="sf-container">
        <div className="elv-faq-layout">
          <div>
            <p className="elv-eyebrow">Dudas frecuentes</p>
            <h2 id="faq-title" className="sf-display mt-2 text-[clamp(1.5rem,3vw,2.1rem)]">Preguntas frecuentes</h2>
            <p className="mt-4 text-[0.95rem] leading-relaxed" style={{ color: 'var(--sf-ink-2)' }}>
              Respuestas claras sobre financiación, Plan Canje, horarios de atención y cómo operar de forma segura en nuestro salón de Quilmes.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <WhatsAppButton
                label="Consultar por WhatsApp"
                message="Hola Elvis Automotores, tengo una consulta sobre financiación y requisitos."
                className="sf-btn sf-btn-primary sf-btn-sm"
              />
            </div>
          </div>
          <div className="elv-faq-list">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="elv-faq-item">
                <summary>
                  <span>{q}</span>
                  <span className="elv-faq-icon" aria-hidden="true"><Plus className="size-4" /></span>
                </summary>
                <p className="elv-faq-answer">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
