'use client'

import { useState, useEffect, useRef } from 'react'
import { ArrowLeft, MapPin, Search } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCityStore, FALLBACK_CITIES } from '@/stores/city'
import { useCities } from '@/hooks/useCities'
import { CityListBody } from '@/components/shared/CitySheet'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { GradientText } from '@/components/shared/GradientText'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import { getClientRootPaths } from '@/lib/routes'

/**
 * Slim, per-page mobile header (Phase 3, flag-gated by
 * `isContextualHeaderEnabled`). Rendered mobile-only; desktop keeps `TopBar`.
 * Primary navigation lives in the bottom tab bar — this header only carries
 * a back affordance (or the logo on top-level tabs), a title, and the city /
 * search shortcuts. Home (`/`) keeps its own hero header, so this returns null
 * there, mirroring `TopBar`.
 */

// Top-level destinations reachable from the bottom nav — these show the logo (no back
// button) since there is nowhere "up" to go. Derived from the nav model (both anon +
// authed, primary + «Ещё») via routes.ts so it can NEVER drift from the bar: hard-coding
// only the authed tabs left anon primaries (/salons, /categories, /help-center) with a
// stray back arrow and /salons with a blank centre for logged-out visitors (audit #3).
const ROOT_TABS = getClientRootPaths()

// Titles for known client routes. Routes not listed (e.g. master profiles)
// render back-only with no title — safer than guessing a dynamic name.
const TITLES: Record<string, string> = {
  '/bookings': 'Мои записи',
  '/chats': 'Чаты',
  '/favorites': 'Избранное',
  '/notifications': 'Уведомления',
  '/profile': 'Профиль',
  '/settings/privacy': 'Приватность',
  '/help': 'Помощь',
  '/help-center': 'Справочный центр',
  '/about': 'О Qleex',
  '/business': 'Для бизнеса',
  '/categories': 'Категории',
  '/cities': 'Города',
  '/legal': 'Документы',
  '/terms': 'Условия',
  '/privacy': 'Конфиденциальность',
}

export function ClientMobileHeader() {
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { selectedCity, setCity } = useCityStore()
  const { data: cities = FALLBACK_CITIES } = useCities()
  const [cityOpen, setCityOpen] = useState(false)

  const headerRef = useRef<HTMLElement>(null)
  // Snapshot the history position we ENTERED the app at. Next App Router tracks a
  // monotonic `idx` on window.history.state; handleBack only browser-backs when we've
  // pushed at least one in-app page since entry, so a deep-link visitor (idx == entry)
  // is never dumped OUT of the app to an external referrer (Google / a Telegram link).
  const entryIdxRef = useRef<number | null>(null)

  // Publish the actually-rendered header height as --topbar-h so banners and
  // content line up under the bar (same contract as TopBar). The guard on
  // h > 0 means the hidden (display:none on desktop) header never writes it.
  useEffect(() => {
    const el = headerRef.current
    if (!el) return
    const root = document.documentElement
    const update = () => {
      const h = el.offsetHeight
      if (h > 0) root.style.setProperty('--topbar-h', `${h}px`)
    }
    update()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(update)
    ro.observe(el)
    // NOTE: do NOT removeProperty on cleanup. When the flag is on, TopBar
    // (desktop) is mounted alongside this header; clearing the var here could
    // wipe a value TopBar/HomeTopBar still owns. The globals.css :root default
    // (3.5rem) bounds any stale-value case.
    return () => ro.disconnect()
  }, [])

  // Capture the history index we entered on, once (see entryIdxRef).
  useEffect(() => {
    if (entryIdxRef.current !== null) return
    const idx = typeof window !== 'undefined' ? (window.history.state as { idx?: number } | null)?.idx : undefined
    if (typeof idx === 'number') entryIdxRef.current = idx
  }, [])

  // Home keeps its dedicated hero header.
  if (pathname === '/') return null

  const isRoot = ROOT_TABS.has(pathname)
  const title = TITLES[pathname] ?? ''

  function handleBack() {
    // Only browser-back when there's an in-app page below where we ENTERED — otherwise a
    // visitor who arrived on a deep link (from Google / a Telegram link) would be dumped
    // out of the app by history.back(). There, land on the catalog instead.
    const curIdx = typeof window !== 'undefined' ? (window.history.state as { idx?: number } | null)?.idx : undefined
    const entryIdx = entryIdxRef.current
    if (typeof curIdx === 'number' && typeof entryIdx === 'number') {
      if (curIdx > entryIdx) router.back()
      else router.push('/masters')
      return
    }
    // Fallback when the history index is unavailable: previous length heuristic.
    if (typeof window !== 'undefined' && window.history.length > 1) router.back()
    else router.push('/masters')
  }

  function handleCitySelect(city: typeof selectedCity) {
    setCity(city)
    setCityOpen(false)
    // On the catalog the URL `?city=` is the source of truth (useCatalogFilters),
    // so write it there too — otherwise the results wouldn't re-scope. Mirrors
    // TopBar.handleCitySelect.
    if (pathname === '/masters') {
      const params = new URLSearchParams(searchParams.toString())
      params.set('city', city.slug)
      router.replace(`/masters?${params.toString()}`, { scroll: false })
    }
  }

  return (
    <>
      <header
        ref={headerRef}
        className="brand-topbar fixed left-0 right-0 top-0 z-40 pt-[var(--sai-top)] md:hidden"
      >
        <div className="flex items-center gap-2 px-4 py-3">
          {/* Left: back or logo */}
          {isRoot ? (
            <Link href="/" className="text-2xl font-semibold" aria-label="Главная">
              <GradientText>Qleex</GradientText>
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleBack}
              aria-label="Назад"
              data-testid="mobile-header-back"
              className="-ml-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-foreground transition-colors hover:bg-surface-tinted active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft size={22} />
            </button>
          )}

          {/* Center: page title (non-root). A non-heading element on purpose — the page's
              own hero renders the document <h1>, so a second <h1> here duplicated it (same
              text twice on /cities, /help-center; a double-h1 SEO/a11y violation elsewhere).
              This bar is a wayfinding label, not the document heading. */}
          {!isRoot && title && (
            <div className="min-w-0 flex-1 truncate text-[17px] font-semibold text-foreground">
              {title}
            </div>
          )}
          {isRoot && <div className="flex-1" />}

          {/* Right: theme + city + search shortcuts */}
          <ThemeToggle variant="icon" />
          <button
            type="button"
            onClick={() => setCityOpen(true)}
            aria-label={`Город: ${selectedCity.name}. Сменить город`}
            data-testid="mobile-header-city"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-tinted text-primary transition-colors hover:bg-border-rest active:scale-[0.97]"
          >
            <MapPin size={18} />
          </button>
          <Link
            href="/masters"
            aria-label="Поиск мастеров"
            data-testid="mobile-header-search"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-tinted text-primary transition-colors hover:bg-border-rest active:scale-[0.97]"
          >
            <Search size={18} />
          </Link>
        </div>
      </header>

      {/* City picker as a bottom Drawer (desktop never reaches this header). */}
      <ResponsiveSheet
        open={cityOpen}
        onOpenChange={setCityOpen}
        title="Выберите город"
        context="mobile_header_city"
      >
        <CityListBody
          selected={selectedCity}
          cities={cities}
          listMaxHeightClass="max-h-[55svh]"
          onSelect={handleCitySelect}
        />
      </ResponsiveSheet>

      {/* Spacer for the fixed header (mobile only). */}
      <div className="h-[var(--topbar-h)] md:hidden" />
    </>
  )
}
