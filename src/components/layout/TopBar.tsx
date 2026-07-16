'use client'

import { useState, useMemo, useEffect, useRef, type FormEvent } from 'react'
import {
  MapPin, ChevronDown, Search, Heart, CalendarDays,
  User, Bell, LogOut, LayoutDashboard, Briefcase, X,
} from 'lucide-react'
import { useCityStore, FALLBACK_CITIES } from '@/stores/city'
import { useCities } from '@/hooks/useCities'
import { useAuthStore } from '@/stores/auth'
import { useBookings } from '@/hooks/useBookings'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { CityPicker, CityListBody } from '@/components/shared/CitySheet'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { GradientText } from '@/components/shared/GradientText'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import { cn } from '@/lib/utils'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useAuthSheetStore } from '@/stores/auth-sheet'

const POPOVER_ITEMS = [
  { href: '/favorites',     icon: Heart,        label: 'Избранное',    auth: true },
  { href: '/bookings',      icon: CalendarDays, label: 'Записи',       auth: true },
  { href: '/profile',       icon: User,         label: 'Профиль',      auth: true },
  { href: '/notifications', icon: Bell,         label: 'Уведомления',  auth: true },
]

const ACTIVE_STATUSES = new Set(['PENDING', 'CONFIRMED', 'CLIENT_ARRIVED'])

export function TopBar() {
  const { selectedCity, setCity } = useCityStore()
  const { data: cities = FALLBACK_CITIES } = useCities()
  const { isAuthenticated, user, logout } = useAuthStore()
  // Before zustand-persist rehydrates from localStorage, `isAuthenticated` is
  // false on first paint — returning users would see "Войти" flash on F5
  // until the silent refresh resolves. Defer the avatar/login decision until
  // we actually know the answer; SSR + first client paint render a same-size
  // invisible placeholder so the flip happens without CLS or wrong content.
  const hydrated = useAuthStore((s) => s.hydrated)
  const refreshing = useAuthStore((s) => s.refreshing)
  const authResolving = !hydrated || refreshing
  const openAuth = useAuthSheetStore((s) => s.openAuth)
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [menuOpen, setMenuOpen] = useState(false)
  const [cityOpen, setCityOpen] = useState(false)
  // Mobile-only city control. Desktop keeps the anchored CityPicker popover;
  // on phones the same city list opens as a bottom Drawer via ResponsiveSheet.
  const [mobileCityOpen, setMobileCityOpen] = useState(false)

  // Keep the search box in sync with the catalog's `q` param so the TopBar and
  // the /masters hero never show contradictory values: the hero (or back/
  // forward, or our own push) updates the URL, and we adopt it here. Same
  // "adjust state while rendering" pattern as useCatalogFilters — compare
  // against the last URL value seen, not against `searchQuery`, so in-progress
  // typing (which changes `searchQuery` before any navigation) isn't clobbered.
  // On pages without a `q` param the box is simply empty, which is correct.
  const urlQuery = searchParams.get('q') ?? ''
  const [searchQuery, setSearchQuery] = useState(urlQuery)
  const [lastUrlQuery, setLastUrlQuery] = useState(urlQuery)
  if (urlQuery !== lastUrlQuery) {
    setLastUrlQuery(urlQuery)
    setSearchQuery(urlQuery)
  }

  const headerRef = useRef<HTMLElement>(null)

  // Publish the actually-rendered header height as --topbar-h so the
  // TopBannerStack lines up exactly under the bar regardless of mobile-
  // search-row toggling or sai-top differences. The static 3.5rem value
  // in globals.css is only a pre-mount fallback.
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
    return () => {
      ro.disconnect()
      root.style.removeProperty('--topbar-h')
    }
  }, [])

  const { data: bookings } = useBookings(isAuthenticated)
  const activeCount = useMemo(
    () => bookings?.filter((b) => ACTIVE_STATUSES.has(b.status)).length ?? 0,
    [bookings],
  )

  // Homepage has its own HomeTopBar
  if (pathname === '/') return null

  const displayName = user?.name ?? user?.phone ?? user?.email ?? ''
  const initials = displayName
    .split(' ')
    .map((w: string) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || null

  function handleLogout() {
    logout()
    setMenuOpen(false)
    router.replace('/')
  }

  // Global search: submitting from any page navigates to the masters catalog,
  // which reads the `q` param via useCatalogFilters. The catalog hero remains
  // the in-page search on /masters itself.
  //
  // When already on /masters, clone the current query string so the search does
  // NOT wipe the active city / category / sort / price filters — it only sets
  // `q`. From any other page we start fresh but still carry the selected city
  // so the catalog opens scoped to it.
  function submitSearch(e: FormEvent) {
    e.preventDefault()
    const q = searchQuery.trim()
    const params = pathname === '/masters'
      ? new URLSearchParams(searchParams.toString())
      : new URLSearchParams()
    if (q) params.set('q', q)
    else params.delete('q')
    if (!params.get('city')) params.set('city', selectedCity.slug)
    const qs = params.toString()
    router.push(qs ? `/masters?${qs}` : '/masters')
    setMenuOpen(false)
  }

  // Picking a city updates the store + cookie (global default). On the catalog,
  // the URL `?city=` is the source of truth, so also write it there — otherwise
  // the chosen city wouldn't appear in the (shareable) URL.
  function handleCitySelect(city: typeof selectedCity) {
    setCity(city)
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
      className="fixed left-0 right-0 top-0 z-40 border-b border-border-rest/60 bg-card pt-[var(--sai-top)]"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">

        {/* Logo — matches HomeTopBar */}
        <Link href="/" className="text-2xl font-semibold sm:text-[28px]">
          <GradientText>Qleex</GradientText>
        </Link>

        {/* Center — Search + Nav */}
        <div className="ml-6 hidden flex-1 items-center gap-1.5 sm:flex">
          <form
            onSubmit={submitSearch}
            role="search"
            className="flex flex-1 items-center gap-2.5 rounded-full border border-interactive bg-card/80 px-4 py-2.5 transition-colors focus-within:border-focus focus-within:bg-card max-w-2xl"
          >
            <Search size={16} className="shrink-0 text-text-muted" />
            <input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoCapitalize="none"
              autoCorrect="off"
              aria-label="Поиск мастеров по каталогу"
              placeholder="Услуга, мастер..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent text-sm font-medium text-foreground outline-none placeholder:text-placeholder"
            />
          </form>
          {/* Мои записи */}
          {(() => {
            const active = pathname.startsWith('/bookings')
            const content = (
              <>
                <CalendarDays size={16} className="shrink-0" />
                <span>Мои записи</span>
                {activeCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold leading-none text-white">
                    {activeCount}
                  </span>
                )}
              </>
            )
            const classes = cn(
              'relative flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm transition-colors',
              active
                ? 'bg-surface-tinted text-primary font-semibold'
                : activeCount > 0
                  ? 'text-foreground font-semibold hover:bg-surface-tinted'
                  : 'text-text-secondary font-medium hover:bg-surface-tinted hover:text-foreground'
            )
            if (!isAuthenticated) {
              return (
                <button onClick={() => openAuth()} className={classes}>
                  {content}
                </button>
              )
            }
            return (
              <Link href="/bookings" className={classes}>
                {content}
              </Link>
            )
          })()}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-3">

          {/* Theme switch — follows the OS, one tap to override (Yandex-Eda-style) */}
          <ThemeToggle variant="icon" />

          {/* City — desktop: anchored popover */}
          <CityPicker
            open={cityOpen}
            onOpenChange={setCityOpen}
            selected={selectedCity}
            onSelect={handleCitySelect}
            cities={cities}
          >
            <button className="hidden items-center gap-1.5 rounded-xl bg-surface-tinted px-3.5 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-border-rest active:scale-[0.97] sm:flex">
              <MapPin size={14} className="text-primary" />
              {selectedCity.name}
              <ChevronDown size={14} className={cn('text-text-muted transition-transform', cityOpen && 'rotate-180')} />
            </button>
          </CityPicker>

          {/* City — mobile: icon button opening a bottom Drawer */}
          <button
            type="button"
            onClick={() => setMobileCityOpen(true)}
            aria-label={`Город: ${selectedCity.name}. Сменить город`}
            data-testid="topbar-city-btn-mobile"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-tinted text-primary transition-colors hover:bg-border-rest active:scale-[0.97] sm:hidden"
          >
            <MapPin size={18} />
          </button>

          {/* Auth: Avatar popover / Login button */}
          {authResolving ? (
            // Same shape as the "Войти" button — invisible reserves the slot
            // so the eventual avatar/button swap-in causes zero CLS and zero
            // "Войти" flash for returning users on F5.
            <div
              aria-hidden
              className="ml-1 rounded-full border border-transparent px-7 py-2.5 text-sm font-bold invisible sm:px-10"
            >
              Войти
            </div>
          ) : isAuthenticated ? (
            <Popover open={menuOpen} onOpenChange={setMenuOpen}>
              <PopoverTrigger asChild>
                <button className="ml-1 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Avatar className="h-11 w-11 cursor-pointer transition-opacity hover:opacity-75">
                    {user?.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.name ?? ''} />}
                    <AvatarFallback className="bg-surface-tinted text-primary text-sm font-semibold">
                      {initials ?? <User size={16} />}
                    </AvatarFallback>
                  </Avatar>
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                side="bottom"
                sideOffset={8}
                className="w-[min(20rem,calc(100vw-2rem))] rounded-2xl p-0 shadow-xl border border-border-rest overflow-hidden max-h-[80svh] overflow-y-auto"
              >
                {/* User card header */}
                <div className="p-4 pb-3">
                  <div className="flex items-start gap-3">
                    <Link
                      href="/profile"
                      onClick={() => setMenuOpen(false)}
                      className="flex flex-1 items-center gap-3 min-w-0 rounded-xl transition-colors hover:bg-surface-tinted -m-1 p-1"
                    >
                      <Avatar className="h-14 w-14 shrink-0">
                        {user?.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.name ?? ''} />}
                        <AvatarFallback className="bg-surface-tinted text-primary text-lg font-semibold">
                          {initials ?? <User size={22} />}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        {user?.name && (
                          <p className="font-bold text-base truncate text-foreground">{user.name}</p>
                        )}
                        {(user?.phone || user?.email) && (
                          <p className="text-sm text-text-muted truncate">
                            {user.phone ?? user.email}
                          </p>
                        )}
                      </div>
                    </Link>
                    <button
                      onClick={() => setMenuOpen(false)}
                      aria-label="Закрыть меню"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full p-1.5 text-text-muted hover:text-foreground hover:bg-surface-tinted transition-colors"
                    >
                      <X size={20} strokeWidth={2.5} />
                    </button>
                  </div>
                </div>

                {/* Popover navigation */}
                <nav className="border-t border-border-rest px-2 py-1 space-y-0.5">
                  {POPOVER_ITEMS.map(({ href, icon: Icon, label, auth }) => {
                    if (auth && !isAuthenticated) return null
                    const active = pathname.startsWith(href)
                    return (
                      <Link
                        key={href}
                        href={href}
                        onClick={() => setMenuOpen(false)}
                        className={cn(
                          'flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition-colors',
                          active
                            ? 'bg-primary text-white'
                            : 'text-foreground hover:bg-surface-tinted'
                        )}
                      >
                        <span className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                          active ? 'bg-white/20' : 'bg-surface-tinted'
                        )}>
                          <Icon size={18} />
                        </span>
                        <span className="text-sm">{label}</span>
                      </Link>
                    )
                  })}

                  {(user?.role === 'MASTER' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') && (
                    <CrossDomainLink
                      targetCtx="master"
                      path="/dashboard"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition-colors text-foreground hover:bg-surface-tinted"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-tinted">
                        <LayoutDashboard size={18} />
                      </span>
                      <span className="text-sm">Кабинет мастера</span>
                    </CrossDomainLink>
                  )}

                  {user?.role === 'CLIENT' && (
                    <CrossDomainLink
                      targetCtx="master"
                      path="/auth"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition-colors text-accent hover:bg-surface-gold"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-gold">
                        <Briefcase size={18} />
                      </span>
                      <div className="flex flex-col">
                        <span className="text-sm">Кабинет мастера</span>
                        <span className="text-[11px] text-text-muted font-normal">Войти как мастер</span>
                      </div>
                    </CrossDomainLink>
                  )}
                </nav>

                {/* Theme */}
                <div className="border-t border-border-rest px-2 py-1">
                  <ThemeToggle variant="menuItem" />
                </div>

                {/* Logout */}
                <div className="border-t border-border-rest px-2 py-1">
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-state-error transition-colors hover:bg-state-error/10"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-state-error/10">
                      <LogOut size={18} />
                    </span>
                    Выйти
                  </button>
                </div>
              </PopoverContent>
            </Popover>
          ) : (
            <button
              onClick={() => openAuth()}
              className="rounded-full border border-primary/20 bg-primary/10 px-7 py-2.5 text-sm font-bold text-foreground backdrop-blur-md transition-all duration-200 hover:bg-primary/20 hover:scale-[1.03] active:scale-[0.98] sm:px-10"
            >
              Войти
            </button>
          )}
        </div>
      </div>

      {/* Mobile search bar — present on every page (homepage uses HomeTopBar) */}
      <div className="border-t border-border-rest/20 px-4 py-2.5 sm:hidden">
        <form
          onSubmit={submitSearch}
          role="search"
          className="flex items-center gap-2.5 rounded-full border border-interactive bg-card/80 px-4 py-2.5 transition-colors focus-within:border-focus focus-within:bg-card"
        >
          <Search size={16} className="shrink-0 text-text-muted" />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoCapitalize="none"
            autoCorrect="off"
            aria-label="Поиск мастеров по каталогу"
            placeholder="Услуга, мастер, салон..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-sm font-medium text-foreground outline-none placeholder:text-placeholder"
          />
        </form>
      </div>
    </header>
    {/* Mobile city control — bottom Drawer (desktop uses the anchored popover above) */}
    <ResponsiveSheet
      open={mobileCityOpen}
      onOpenChange={setMobileCityOpen}
      title="Выберите город"
      context="topbar_city"
    >
      <CityListBody
        selected={selectedCity}
        cities={cities}
        listMaxHeightClass="max-h-[55svh]"
        onSelect={(city) => {
          handleCitySelect(city)
          setMobileCityOpen(false)
        }}
      />
    </ResponsiveSheet>
    {/* Spacer for fixed header */}
    <div className="h-[var(--topbar-h)]" />
    </>
  )
}
