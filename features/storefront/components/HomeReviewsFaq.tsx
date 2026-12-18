'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Star } from 'lucide-react'
import { WhatsAppButton } from './WhatsAppButton'

import { isEnabled, site } from '@/features/site'
import { useStorefrontBusiness } from './StorefrontBusinessProvider'

// Reseñas y preguntas frecuentes salen de site.config.ts (content.reviews / content.faq).
// Solo reseñas reales: sin reseñas cargadas la sección no se muestra.
const REVIEWS = site.content.reviews
const FAQ = site.content.faq

function Stars({ label }: { label: string }) {
  return (
    <span className="sb-stars" role="img" aria-label={label}>
      {Array.from({ length: 5 }, (_, i) => <Star key={i} className="size-4" fill="currentColor" strokeWidth={0} aria-hidden="true" />)}
    </span>
  )
}

export function HomeReviews() {
  if (!isEnabled('storefront.reviews') || REVIEWS.length === 0) return null
  return <ReviewsCarousel />
}

function ReviewsCarousel() {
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
    <section className="sb-reviews-section" id="resenas-google" aria-labelledby="reviews-title">
      <div className="sf-container">
        <div className="sb-reviews-head">
          <div>
            <p className="sb-eyebrow">Opiniones</p>
            <h2 id="reviews-title" className="sf-display mt-2 text-[clamp(1.5rem,3vw,2.1rem)]">Lo que dicen nuestros clientes</h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="sb-reviews-controls">
              <button type="button" className="sb-carousel-btn" onClick={() => goTo(current - 1)} aria-label="Reseña anterior"><ChevronLeft className="size-5" aria-hidden="true" /></button>
              <button type="button" className="sb-carousel-btn" onClick={() => goTo(current + 1)} aria-label="Reseña siguiente"><ChevronRight className="size-5" aria-hidden="true" /></button>
            </div>
          </div>
        </div>

        <div ref={viewport} className="sb-reviews-viewport" role="region" aria-label="Carrusel de reseñas" tabIndex={0}>
          {REVIEWS.map((r) => (
            <article key={r.name} className="sb-review-card">
              <div>
                <Stars label="5 de 5 estrellas" />
                <p className="sb-review-text mt-3">“{r.text}”</p>
              </div>
              <div className="sb-review-author">
                <span className="sb-review-avatar" aria-hidden="true">{r.initials}</span>
                <div>
                  <p className="sb-review-name">{r.name}</p>
                  <p className="sb-review-meta">{r.when}</p>
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="sb-reviews-footer">
          <div className="sb-reviews-dots" aria-label="Paginación de reseñas">
            {REVIEWS.map((r, i) => (
              <button key={r.name} type="button" className="sb-reviews-dot" onClick={() => goTo(i)} aria-label={`Ir a la reseña ${i + 1}`} aria-current={i === current || undefined} />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export function HomeFaq() {
  const business = useStorefrontBusiness()
  if (!isEnabled('storefront.faq') || FAQ.length === 0) return null
  return (
    <section className="sb-faq-section" id="preguntas-frecuentes" aria-labelledby="faq-title">
      <div className="sf-container">
        <div className="sb-faq-layout">
          <div>
            <p className="sb-eyebrow">Dudas frecuentes</p>
            <h2 id="faq-title" className="sf-display mt-2 text-[clamp(1.5rem,3vw,2.1rem)]">Preguntas frecuentes</h2>
            <p className="mt-4 text-[0.95rem] leading-relaxed" style={{ color: 'var(--sf-ink-2)' }}>
              Respuestas claras sobre financiación, toma de usados, horarios de atención y cómo operar de forma segura.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <WhatsAppButton
                label="Consultar por WhatsApp"
                message={`Hola ${business.shortName}, tengo una consulta.`}
                className="sf-btn sf-btn-primary sf-btn-sm"
              />
            </div>
          </div>
          <div className="sb-faq-list">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="sb-faq-item">
                <summary>
                  <span>{q}</span>
                  <span className="sb-faq-icon" aria-hidden="true"><Plus className="size-4" /></span>
                </summary>
                <p className="sb-faq-answer">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
