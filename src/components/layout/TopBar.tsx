'use client'

import {
  MapPin, ChevronDown, Sparkles, CalendarDays,
  User, LogOut, LayoutDashboard, Briefcase, X,
} from 'lucide-react'
import { useCityStore, FALLBACK_CITIES } from '@/stores/city'
import { useCities } from '@/hooks/useCities'
import { useAuthStore } from '@/stores/auth'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { CityPicker } from '@/components/shared/CitySheet'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { cn } from '@/lib/utils'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useState } from 'react'
import { buildFullPath, buildLocalAuthUrl } from '@/lib/urls'

const NAV_ITEMS = [
  { href: '/masters',  icon: Sparkles,     label: 'Мастера',  auth: false },
  { href: '/bookings', icon: CalendarDays, label: 'Записи',   auth: true  },
]

export function TopBar() {
  const { selectedCity, setCity } = useCityStore()
  const { data: cities = FALLBACK_CITIES } = useCities()
  const { isAuthenticated, user, logout } = useAuthStore()
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const search = searchParams.toString()
  const [menuOpen, setMenuOpen] = useState(false)
  const [cityOpen, setCityOpen] = useState(false)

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

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-popover/95 backdrop-blur supports-[backdrop-filter]:bg-popover/80 pt-[var(--sai-top)]">
      <div className="flex items-center justify-between px-4 py-3">

        {/* Логотип */}
        <Link href="/" className="text-3xl font-bold tracking-tight text-primary font-display">Qleex</Link>

        {/* Правая сторона */}
        <div className="flex items-center gap-1">

          {/* Город */}
          <CityPicker
            open={cityOpen}
            onOpenChange={setCityOpen}
            selected={selectedCity}
            onSelect={setCity}
            cities={cities}
          >
            <Button variant="ghost" className="gap-1.5 px-3 h-10 text-base font-medium">
              <MapPin size={16} className="text-primary" />
              {selectedCity.name}
              <ChevronDown size={15} className={cn('text-muted-foreground transition-transform duration-[--duration-micro]', cityOpen && 'rotate-180')} />
            </Button>
          </CityPicker>

          {/* Профильный попавер / Войти */}
          {isAuthenticated ? (
            <Popover open={menuOpen} onOpenChange={setMenuOpen}>
              <PopoverTrigger asChild>
                <button className="ml-1 rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <Avatar className="h-10 w-10 cursor-pointer hover:opacity-75 transition-opacity duration-[--duration-micro]">
                    <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                      {initials ?? <User size={16} />}
                    </AvatarFallback>
                  </Avatar>
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                side="bottom"
                sideOffset={8}
                className="w-[min(20rem,calc(100vw-2rem))] rounded-2xl p-0 shadow-xl border border-border overflow-hidden max-h-[80vh] overflow-y-auto"
              >
                {/* Шапка — карточка пользователя (ведёт в профиль) */}
                <div className="p-4 pb-3">
                  <div className="flex items-start gap-3">
                    <Link
                      href="/profile"
                      onClick={() => setMenuOpen(false)}
                      className="flex flex-1 items-center gap-3 min-w-0 rounded-xl transition-colors duration-[--duration-micro] hover:bg-muted -m-1 p-1"
                    >
                      <Avatar className="h-14 w-14 shrink-0">
                        <AvatarFallback className="bg-primary/10 text-primary text-lg font-semibold">
                          {initials ?? <User size={22} />}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        {user?.name && (
                          <p className="font-bold text-base truncate">{user.name}</p>
                        )}
                        {(user?.phone || user?.email) && (
                          <p className="text-sm text-muted-foreground truncate">
                            {user.phone ?? user.email}
                          </p>
                        )}
                      </div>
                    </Link>
                    <button
                      onClick={() => setMenuOpen(false)}
                      className="shrink-0 rounded-full p-1.5 text-foreground/70 hover:text-foreground hover:bg-muted transition-colors duration-[--duration-micro]"
                    >
                      <X size={20} strokeWidth={2.5} />
                    </button>
                  </div>
                </div>

                {/* Навигация */}
                <nav className="border-t border-border px-2 py-1 space-y-0.5">
                  {NAV_ITEMS.map(({ href, icon: Icon, label, auth }) => {
                    if (auth && !isAuthenticated) return null
                    const active = pathname.startsWith(href)
                    return (
                      <Link
                        key={href}
                        href={href}
                        onClick={() => setMenuOpen(false)}
                        className={cn(
                          'flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition-colors duration-[--duration-micro]',
                          active
                            ? 'bg-primary text-primary-foreground'
                            : 'text-foreground hover:bg-muted'
                        )}
                      >
                        <span className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                          active ? 'bg-primary-foreground/20' : 'bg-muted'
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
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition-colors duration-[--duration-micro] text-foreground hover:bg-muted"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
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
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition-colors duration-[--duration-micro] text-orange-600 hover:bg-orange-50 dark:text-orange-400 dark:hover:bg-orange-950/30"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-500/10">
                        <Briefcase size={18} />
                      </span>
                      <div className="flex flex-col">
                        <span className="text-sm">Кабинет мастера</span>
                        <span className="text-[11px] text-muted-foreground font-normal">Войти как мастер</span>
                      </div>
                    </CrossDomainLink>
                  )}
                </nav>

                {/* Выйти */}
                <div className="border-t border-border px-2 py-1">
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-destructive transition-colors duration-[--duration-micro] hover:bg-destructive/10"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-destructive/10">
                      <LogOut size={18} />
                    </span>
                    Выйти
                  </button>
                </div>
              </PopoverContent>
            </Popover>
          ) : (
            <Link href={buildLocalAuthUrl(buildFullPath(pathname, search))}>
              <Button className="ml-1 px-6 h-10 text-base font-semibold shadow-sm">
                Войти
              </Button>
            </Link>
          )}

        </div>
      </div>
    </header>
  )
}
