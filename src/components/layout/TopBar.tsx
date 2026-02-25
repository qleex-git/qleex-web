'use client'

import {
  MapPin, ChevronDown, Sparkles, CalendarDays,
  User, LogOut, LayoutDashboard, X,
} from 'lucide-react'
import { useCityStore, CITIES } from '@/stores/city'
import { useAuthStore } from '@/stores/auth'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useState } from 'react'

const NAV_ITEMS = [
  { href: '/masters',  icon: Sparkles,     label: 'Мастера',  auth: false },
  { href: '/bookings', icon: CalendarDays, label: 'Записи',   auth: true  },
]

export function TopBar() {
  const { selectedCity, setCity } = useCityStore()
  const { isAuthenticated, user, logout } = useAuthStore()
  const pathname = usePathname()
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const [cityOpen, setCityOpen] = useState(false)

  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/support') ||
    pathname.startsWith('/master/') ||
    pathname.startsWith('/auth')
  ) return null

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
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="flex items-center justify-between px-4 py-3">

        {/* Логотип */}
        <Link href="/" className="text-3xl font-extrabold tracking-tight text-primary">Qlee</Link>

        {/* Правая сторона */}
        <div className="flex items-center gap-1">

          {/* Город */}
          <Popover open={cityOpen} onOpenChange={setCityOpen}>
            <PopoverTrigger asChild>
              <Button variant="ghost" className="gap-1.5 px-3 h-10 text-base font-medium">
                <MapPin size={16} className="text-primary" />
                {selectedCity.name}
                <ChevronDown size={15} className={cn('text-muted-foreground transition-transform', cityOpen && 'rotate-180')} />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" side="bottom" sideOffset={8} className="w-52 rounded-2xl p-2 shadow-xl border">
              {CITIES.map((city) => (
                <button
                  key={city.id}
                  onClick={() => { setCity(city); setCityOpen(false) }}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                    selectedCity.id === city.id
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted'
                  )}
                >
                  <MapPin size={15} />
                  {city.name}
                </button>
              ))}
            </PopoverContent>
          </Popover>

          {/* Профильный попавер / Войти */}
          {isAuthenticated ? (
            <Popover open={menuOpen} onOpenChange={setMenuOpen}>
              <PopoverTrigger asChild>
                <button className="ml-1 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Avatar className="h-10 w-10 cursor-pointer hover:opacity-75 transition-opacity">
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
                className="w-80 rounded-2xl p-0 shadow-xl border overflow-hidden"
              >
                {/* Шапка — карточка пользователя (ведёт в профиль) */}
                <div className="p-4 pb-3">
                  <div className="flex items-start gap-3">
                    <Link
                      href="/profile"
                      onClick={() => setMenuOpen(false)}
                      className="flex flex-1 items-center gap-3 min-w-0 rounded-xl transition-colors hover:bg-muted -m-1 p-1"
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
                      className="shrink-0 rounded-full p-1.5 text-foreground/70 hover:text-foreground hover:bg-muted transition-colors"
                    >
                      <X size={20} strokeWidth={2.5} />
                    </button>
                  </div>
                </div>

                {/* Навигация */}
                <nav className="border-t px-2 py-1 space-y-0.5">
                  {NAV_ITEMS.map(({ href, icon: Icon, label, auth }) => {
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
                            ? 'bg-primary text-primary-foreground'
                            : 'text-foreground hover:bg-muted'
                        )}
                      >
                        <span className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                          active ? 'bg-white/20' : 'bg-muted'
                        )}>
                          <Icon size={18} />
                        </span>
                        <span className="text-sm">{label}</span>
                      </Link>
                    )
                  })}

                  {(user?.role === 'MASTER' || user?.role === 'ADMIN') && (
                    <Link
                      href="/master/dashboard"
                      onClick={() => setMenuOpen(false)}
                      className={cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition-colors',
                        pathname.startsWith('/master/')
                          ? 'bg-primary text-primary-foreground'
                          : 'text-foreground hover:bg-muted'
                      )}
                    >
                      <span className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                        pathname.startsWith('/master/') ? 'bg-white/20' : 'bg-muted'
                      )}>
                        <LayoutDashboard size={18} />
                      </span>
                      <span className="text-sm">Кабинет мастера</span>
                    </Link>
                  )}
                </nav>

                {/* Выйти */}
                <div className="border-t px-2 py-1">
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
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
            <Link href={`/auth?from=${encodeURIComponent(pathname)}`}>
              <Button className="ml-1 px-6 h-10 text-base font-semibold rounded-xl shadow-sm">
                Войти
              </Button>
            </Link>
          )}

        </div>
      </div>
    </header>
  )
}
