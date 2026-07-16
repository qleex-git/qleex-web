'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import Link from 'next/link'
import { User, LogOut, CalendarDays, Heart, Bell, LayoutDashboard, Briefcase, X } from 'lucide-react'
import { GradientText } from '@/components/shared/GradientText'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'next/navigation'


interface HomeTopBarProps {
  readonly scrollY: number
  readonly isAuthenticated: boolean
  readonly onLogin: () => void
  readonly onCreateProfile: () => void
}

const POPOVER_ITEMS = [
  { href: '/favorites',     icon: Heart,        label: 'Избранное'   },
  { href: '/bookings',      icon: CalendarDays, label: 'Записи'      },
  { href: '/profile',       icon: User,         label: 'Профиль'     },
  { href: '/notifications', icon: Bell,         label: 'Уведомления' },
]

export function HomeTopBar({ scrollY, isAuthenticated, onLogin }: HomeTopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [avatarOpen, setAvatarOpen] = useState(false)
  const { user, logout } = useAuthStore()
  // Before zustand-persist rehydrates from localStorage, `isAuthenticated` is
  // false on first paint. Without this gate, returning users see "Войти" flash
  // on every reload until the silent refresh resolves a few frames later. We
  // render an invisible same-shape placeholder during the resolving window so
  // the decision waits until we actually know the answer — server + first
  // client paint render the placeholder, then it flips straight to avatar OR
  // "Войти" without ever showing the wrong one.
  const hydrated = useAuthStore((s) => s.hydrated)
  const refreshing = useAuthStore((s) => s.refreshing)
  const authResolving = !hydrated || refreshing
  const router = useRouter()
  const headerRef = useRef<HTMLElement>(null)

  // Publish the actually-rendered header height as --topbar-h so the
  // TopBannerStack (which sits at `top: var(--topbar-h)`) lines up exactly
  // under it. Static `3.5rem` from globals.css doesn't match the
  // homepage's larger Lora-logo header (~68px), causing the banner to
  // peek under the bar once HomeTopBar turns opaque on scroll.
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

  const progress = Math.min(scrollY / 80, 1)
  const bgOpacity = progress * 0.97
  const borderOpacity = progress * 0.15
  const blur = progress * 12

  const toggleMenu = useCallback(() => setMenuOpen(prev => !prev), [])

  const displayName = user?.name ?? user?.phone ?? user?.email ?? ''
  const initials = displayName
    .split(' ')
    .map((w: string) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || null

  function handleLogout() {
    logout()
    setAvatarOpen(false)
    router.replace('/')
  }

  return (
    <>
    <header
      ref={headerRef}
      className="fixed left-0 right-0 top-0 z-40"
      style={{
        // When the mobile menu is open, force a solid bar so it doesn't sit
        // transparently over the hero (which looked disjointed). Uses the
        // card token via color-mix so the scroll-fade is theme-aware (dark too).
        background: menuOpen
          ? 'var(--q-surface-card)'
          : `color-mix(in srgb, var(--q-surface-card) ${bgOpacity * 100}%, transparent)`,
        borderBottom: `1px solid rgba(var(--raw-violet-rgb), ${menuOpen ? 0.12 : borderOpacity})`,
        backdropFilter: blur > 0 ? `blur(${blur}px)` : 'none',
        WebkitBackdropFilter: blur > 0 ? `blur(${blur}px)` : 'none',
        transition: 'background 0.3s, border-bottom 0.3s, backdrop-filter 0.3s',
      }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
        <Link href="/" className="text-2xl font-semibold sm:text-[28px]">
          <GradientText>Qleex</GradientText>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex">
          {([
            { label: 'Мастера', href: '/masters' },
            { label: 'Записи', href: '/bookings' },
            { label: 'Избранное', href: '/favorites' },
          ] as const).map(item => (
            <Link
              key={item.label}
              href={item.href}
              className="rounded-xl px-4 py-2 text-sm font-medium text-text-deep transition-colors hover:bg-surface-tinted hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right side */}
        <div className="flex items-center gap-3">
          <ThemeToggle variant="icon" />
          {authResolving ? (
            // Same shape as the "Войти" button below — invisible content
            // reserves the layout slot so the eventual avatar/button swap-in
            // causes zero CLS and zero "Войти" flash.
            <div
              aria-hidden
              className="rounded-full border border-transparent px-10 py-2.5 text-sm font-bold invisible"
            >
              Войти
            </div>
          ) : isAuthenticated ? (
            <Popover open={avatarOpen} onOpenChange={setAvatarOpen}>
              <PopoverTrigger asChild>
                <button className="flex h-11 w-11 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Avatar className="h-10 w-10 cursor-pointer transition-opacity hover:opacity-75">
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
                      onClick={() => setAvatarOpen(false)}
                      className="flex flex-1 items-center gap-3 min-w-0 rounded-xl transition-colors hover:bg-surface-tinted -m-1 p-1"
                    >
                      <Avatar className="h-14 w-14 shrink-0">
                        {user?.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.name ?? ''} />}
                        <AvatarFallback className="bg-surface-tinted text-primary text-lg font-semibold">
                          {initials ?? <User size={22} />}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        {user?.name && <p className="font-bold text-base truncate text-foreground">{user.name}</p>}
                        {(user?.phone || user?.email) && (
                          <p className="text-sm text-text-muted truncate">{user.phone ?? user.email}</p>
                        )}
                      </div>
                    </Link>
                    <button onClick={() => setAvatarOpen(false)} className="shrink-0 rounded-full p-1.5 text-text-muted hover:text-foreground hover:bg-surface-tinted transition-colors">
                      <X size={20} strokeWidth={2.5} />
                    </button>
                  </div>
                </div>

                {/* Nav */}
                <nav className="border-t border-border-rest px-2 py-1 space-y-0.5">
                  {POPOVER_ITEMS.map(({ href, icon: Icon, label }) => (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setAvatarOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium text-foreground transition-colors hover:bg-surface-tinted"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-tinted">
                        <Icon size={18} />
                      </span>
                      <span className="text-sm">{label}</span>
                    </Link>
                  ))}

                  {(user?.role === 'MASTER' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') && (
                    <CrossDomainLink
                      targetCtx="master"
                      path="/dashboard"
                      onClick={() => setAvatarOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium text-foreground transition-colors hover:bg-surface-tinted"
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
                      onClick={() => setAvatarOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium text-accent transition-colors hover:bg-surface-gold"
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
              onClick={onLogin}
              className="rounded-full border border-primary/20 bg-primary/10 px-10 py-2.5 text-sm font-bold text-foreground backdrop-blur-md transition-all duration-200 hover:bg-primary/20 hover:scale-[1.03] active:scale-[0.98]"
            >
              Войти
            </button>
          )}

          {/* Mobile hamburger */}
          <button
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-border-interactive bg-card/80 text-primary md:hidden"
            onClick={toggleMenu}
            aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? (
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile menu — solid panel with a backdrop scrim so the hero behind it
          is dimmed and tapping outside closes it. */}
      {menuOpen && (
        <div className="border-t border-border-interactive bg-card px-5 pb-6 pt-4 shadow-[0_12px_24px_rgba(0,0,0,0.08)] md:hidden">
          <nav className="flex flex-col gap-1">
            {([
              { label: 'Мастера', href: '/masters' },
              { label: 'Записи', href: '/bookings' },
              { label: 'Избранное', href: '/favorites' },
            ] as const).map(item => (
              <Link
                key={item.label}
                href={item.href}
                className="rounded-xl px-4 py-3 text-base font-medium text-text-deep transition-colors hover:bg-surface-tinted active:bg-surface-tinted"
                onClick={toggleMenu}
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-1 border-t border-border-rest pt-1">
              <ThemeToggle variant="menuItem" />
            </div>
          </nav>
        </div>
      )}
    </header>
    {/* Backdrop — sits below the header (z-30) so the bar + menu (z-40) stay
        above it; dims the hero and closes the menu on tap. */}
    {menuOpen && (
      <button
        type="button"
        aria-label="Закрыть меню"
        onClick={toggleMenu}
        className="fixed inset-0 top-[var(--topbar-h,4rem)] z-30 cursor-default bg-black/20 md:hidden"
      />
    )}
    </>
  )
}
