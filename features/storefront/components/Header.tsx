'use client'

import { installPhotoFallback } from '@/features/storefront/lib/photoFallback'
if (typeof window !== 'undefined') installPhotoFallback()

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowUpRight, Menu, Phone, SquareStack, UserRound, X } from 'lucide-react'
import { getComparisonVehicles } from '@/features/storefront/lib/comparison'
import { isEscapeKey, restoreFocusAfterClose } from '../lib/dialogAccessibility'
import { BrandMark } from './BrandMark'
import { Container } from './Container'
import { WhatsAppButton } from './WhatsAppButton'
import { useStorefrontBusiness } from './StorefrontBusinessProvider'
import { clubFont } from '../lib/clubFont'
import { isEnabled, isPathEnabled, site } from '@/features/site'

// Barra superior (la misma en todo el sitio, también en el club). Cada enlace aparece solo si
// su módulo está encendido en site.config.ts.
const NAV_LEFT = [
  { href: '/', label: 'Inicio' },
  { href: '/inventory', label: 'Autos' },
  { href: '/ofertas', label: 'Ofertas' },
  { href: '/financing', label: 'Financiación' },
].filter((item) => isPathEnabled(item.href))
const NAV_CENTER = [{ href: '/club', label: site.apps.clubName, match: '/club', club: true }].filter((item) => isPathEnabled(item.href))
const NAV_RIGHT = [
  { href: '/nosotros', label: 'Nosotros' },
  { href: '/contact', label: 'Contacto' },
].filter((item) => isPathEnabled(item.href))

const MENU = [
  ...NAV_LEFT,
  { href: '/trade-in', label: site.content.tradeInTitle },
  { href: '/test-drive', label: 'Prueba de manejo' },
  { href: '/service', label: 'Taller' },
  ...NAV_CENTER,
  ...NAV_RIGHT,
  { href: '/account', label: 'Mi cuenta' },
].filter((item) => isPathEnabled(item.href))

type NavItem = { href: string; label: string; match?: string; club?: boolean }

function isActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function Header() {
  const pathname = usePathname() || '/'
  const business = useStorefrontBusiness()
  const [savedCount, setSavedCount] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const sync = () => setSavedCount(getComparisonVehicles().length)
    sync()
    window.addEventListener('comparison-updated', sync)
    return () => window.removeEventListener('comparison-updated', sync)
  }, [])

  // Close the menu when the route changes (state-during-render, not an effect).
  const [menuPath, setMenuPath] = useState(pathname)
  if (menuPath !== pathname) {
    setMenuPath(pathname)
    setMenuOpen(false)
  }

  const closeMenuFromKeyboard = () => {
    setMenuOpen(false)
    restoreFocusAfterClose(menuButtonRef.current)
  }

  const handleHeaderKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!menuOpen || !isEscapeKey(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    closeMenuFromKeyboard()
  }

  const hasPhone = Boolean(business.phoneHref && business.phoneDisplay)

  return (
    <header className="sticky top-0 z-50" onKeyDown={handleHeaderKeyDown}>
      <div className="sf-band border-b" style={{ borderColor: 'var(--sf-rule-dark)' }}>
        <Container className="flex h-[4.5rem] items-center gap-3 md:h-24">
          <BrandMark className="flex-1 lg:flex-none lg:shrink-0" />

          <nav className="mx-auto hidden min-w-0 items-center gap-0 lg:flex 2xl:gap-2" aria-label="Principal">
            {[...NAV_LEFT, ...NAV_CENTER, ...NAV_RIGHT].map((item) => <NavLink key={item.href} item={item} pathname={pathname} />)}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1.5 lg:ml-6">
            {/* On phones Compare lives in the menu (and the compare bar) until something is selected. */}
            <Link
              href="/compare"
              className={`relative size-11 place-items-center rounded-[3px] transition-colors hover:text-[var(--sf-accent)] hidden`}
              aria-label={`Comparar vehículos${savedCount ? `, ${savedCount} seleccionados` : ''}`}
            >
              <SquareStack className="size-5" aria-hidden="true" />
              {savedCount > 0 && (
                <span
                  className="sf-figure absolute right-1 top-1 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-[2px] px-1 text-xs font-bold"
                  style={{ background: 'var(--sf-accent-fill)', color: 'var(--sf-accent-ink)' }}
                >
                  {savedCount}
                </span>
              )}
            </Link>

            {isEnabled('storefront.account') && <Link
              href="/account"
              aria-current={isActive(pathname, '/account') || isActive(pathname, '/panel') ? 'page' : undefined}
              className="sb-account-btn"
              aria-label="Mi cuenta"
            >
              <UserRound className="size-[1.125rem] shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Mi cuenta</span>
            </Link>}

            <button
              ref={menuButtonRef}
              type="button"
              className="grid size-11 place-items-center rounded-[3px] transition-colors hover:text-[var(--sf-accent)] lg:hidden"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-controls="storefront-mobile-menu"
              aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            >
              {menuOpen ? <X className="size-6" aria-hidden="true" /> : <Menu className="size-7" strokeWidth={1.5} aria-hidden="true" />}
            </button>
          </div>
        </Container>
      </div>

      {isEnabled('storefront.whatsappButton') && <WhatsAppButton iconOnly label="Consulta por WhatsApp" className="sb-wa-float" />}
      {menuOpen && (
        <div
          id="storefront-mobile-menu"
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-b lg:hidden"
          style={{ background: 'var(--sf-sign)', borderColor: 'var(--sf-rule)', boxShadow: 'var(--sf-shadow-float)' }}
        >
          <Container className="flex flex-col py-4">
            <nav aria-label="Menú móvil">
              {MENU.map((item) => {
                const active = isActive(pathname, (item as NavItem).match ?? item.href)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className="sf-heading sf-caps flex min-h-12 items-center justify-between border-b text-[length:var(--sf-text-lg)] last:border-0"
                    style={{ borderColor: 'var(--sf-rule)', color: active ? 'var(--sf-accent)' : 'var(--sf-ink)' }}
                  >
                    {(item as NavItem).club ? <span className={`${clubFont.className} sb-club-nav normal-case text-[1.6rem]`}>{item.label}</span> : item.label}
                  </Link>
                )
              })}
            </nav>
            {(hasPhone || business.directionsHref) && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                {hasPhone && (
                  <a href={business.phoneHref} className="sf-btn sf-btn-ghost">
                    <Phone className="size-4" aria-hidden="true" />
                    Llamar
                  </a>
                )}
                {business.directionsHref && (
                  <a href={business.directionsHref} target="_blank" rel="noreferrer" className="sf-btn sf-btn-ghost">
                    Cómo llegar
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </Container>
        </div>
      )}
    </header>
  )
}

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item.match ?? item.href)
  if (item.club) {
    return (
      <Link href={item.href} aria-current={active ? 'page' : undefined} data-active={active || undefined}
        className={`${clubFont.className} sb-club-nav sf-nav-link relative whitespace-nowrap px-2 py-1 xl:px-2.5 2xl:px-3`}>
        {item.label}
      </Link>
    )
  }
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className="sf-caps sf-nav-link relative whitespace-nowrap px-2 py-2 text-[0.72rem] font-semibold xl:px-2.5 2xl:px-3 transition-colors hover:text-[var(--sf-accent)]"
      data-active={active || undefined}
      style={{ color: active ? 'var(--sf-accent)' : 'var(--sf-ink)' }}
    >
      {item.label}
    </Link>
  )
}
