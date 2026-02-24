'use client'

import {
  MapPin, ChevronDown, Menu, Search, CalendarDays,
  User, LogOut, LayoutDashboard,
} from 'lucide-react'
import { useCityStore, CITIES } from '@/stores/city'
import { useAuthStore } from '@/stores/auth'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'

const NAV_ITEMS = [
  { href: '/masters',  icon: Search,       label: 'Мастера',  auth: false },
  { href: '/bookings', icon: CalendarDays, label: 'Записи',   auth: true  },
  { href: '/profile',  icon: User,         label: 'Профиль',  auth: true  },
]

export function TopBar() {
  const { selectedCity, setCity } = useCityStore()
  const { isAuthenticated, user, logout } = useAuthStore()
  const pathname = usePathname()
  const router = useRouter()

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
    router.replace('/')
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">

        {/* Логотип */}
        <Link href="/" className="text-xl font-bold tracking-tight text-primary">Qlee</Link>

        {/* Правая сторона */}
        <div className="flex items-center gap-0.5">

          {/* Город */}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-1 px-2 text-sm font-medium">
                <MapPin size={14} className="text-primary" />
                {selectedCity.name}
                <ChevronDown size={13} className="text-muted-foreground" />
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-2xl">
              <SheetHeader>
                <SheetTitle>Выберите город</SheetTitle>
              </SheetHeader>
              <div className="mt-4 flex flex-col gap-2 pb-6">
                {CITIES.map((city) => (
                  <button
                    key={city.id}
                    onClick={() => setCity(city)}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-colors',
                      selectedCity.id === city.id
                        ? 'bg-primary/10 text-primary font-medium'
                        : 'hover:bg-muted'
                    )}
                  >
                    <MapPin size={16} />
                    {city.name}
                  </button>
                ))}
              </div>
            </SheetContent>
          </Sheet>

          {/* Войти / Аватарка */}
          {isAuthenticated ? (
            <Link href="/profile" className="ml-1">
              <Avatar className="h-8 w-8 cursor-pointer hover:opacity-75 transition-opacity">
                <AvatarFallback className="bg-muted text-muted-foreground text-xs font-semibold">
                  {initials ?? <User size={14} />}
                </AvatarFallback>
              </Avatar>
            </Link>
          ) : (
            <Link href={`/auth?from=${encodeURIComponent(pathname)}`}>
              <Button variant="ghost" size="sm" className="px-3 text-sm font-medium">
                Войти
              </Button>
            </Link>
          )}

          {/* Гамбургер-меню */}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9">
                <Menu size={20} />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="flex w-72 flex-col p-0">
              <SheetHeader className="border-b px-5 pb-4 pt-6">
                <SheetTitle className="text-left text-lg font-bold tracking-tight text-primary">
                  Qlee
                </SheetTitle>
              </SheetHeader>

              {/* Навигация */}
              <nav className="flex-1 space-y-1 px-3 py-4">
                {NAV_ITEMS.map(({ href, icon: Icon, label, auth }) => {
                  if (auth && !isAuthenticated) return null
                  const active = pathname.startsWith(href)
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={cn(
                        'flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors',
                        active
                          ? 'bg-primary/10 text-primary'
                          : 'text-foreground hover:bg-muted'
                      )}
                    >
                      <Icon size={18} />
                      {label}
                    </Link>
                  )
                })}

                {(user?.role === 'MASTER' || user?.role === 'ADMIN') && (
                  <Link
                    href="/master/dashboard"
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors',
                      pathname.startsWith('/master/')
                        ? 'bg-primary/10 text-primary'
                        : 'text-foreground hover:bg-muted'
                    )}
                  >
                    <LayoutDashboard size={18} />
                    Кабинет мастера
                  </Link>
                )}
              </nav>

              {/* Выйти / Войти */}
              <div className="border-t px-3 pb-6 pt-4">
                {isAuthenticated ? (
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
                  >
                    <LogOut size={18} />
                    Выйти
                  </button>
                ) : (
                  <Link href={`/auth?from=${encodeURIComponent(pathname)}`}>
                    <button className="flex w-full items-center gap-3 rounded-xl bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
                      <User size={18} />
                      Войти
                    </button>
                  </Link>
                )}
              </div>
            </SheetContent>
          </Sheet>

        </div>
      </div>
    </header>
  )
}
