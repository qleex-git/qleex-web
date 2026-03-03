'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  ScrollText,
  BarChart3,
  HeadphonesIcon,
  LogOut,
  ChevronRight,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'next/navigation'

interface NavItem {
  href: string
  icon: React.ElementType
  label: string
}

const adminNav: NavItem[] = [
  { href: '/admin', icon: LayoutDashboard, label: 'Дашборд' },
  { href: '/admin/analytics', icon: BarChart3, label: 'Аналитика' },
  { href: '/admin/users', icon: Users, label: 'Пользователи' },
  { href: '/admin/bookings', icon: CalendarDays, label: 'Записи' },
  { href: '/admin/audit', icon: ScrollText, label: 'Аудит' },
]

const supportNav: NavItem[] = [
  { href: '/support', icon: LayoutDashboard, label: 'Дашборд' },
  { href: '/support/bookings', icon: CalendarDays, label: 'Записи' },
  { href: '/support/users', icon: Users, label: 'Пользователи' },
]

export function AdminSidebar({ variant = 'admin' }: { variant?: 'admin' | 'support' }) {
  const pathname = usePathname()
  const { logout } = useAuthStore()
  const router = useRouter()
  const nav = variant === 'admin' ? adminNav : supportNav
  const title = variant === 'admin' ? 'Admin' : 'Support'
  const accent = variant === 'admin' ? 'text-purple-600' : 'text-blue-600'

  function handleLogout() {
    logout()
    router.replace('/')
  }

  return (
    <aside className="hidden md:flex h-full w-56 shrink-0 flex-col border-r bg-card">
      {/* Logo */}
      <div className="flex h-14 items-center gap-2 border-b px-4">
        <span className="text-lg font-bold text-primary">Qleex</span>
        <span className={cn('text-xs font-semibold rounded-md bg-muted px-1.5 py-0.5', accent)}>
          {title}
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-0.5 px-2 py-3">
        {nav.map(({ href, icon: Icon, label }) => {
          const active =
            href === '/admin' || href === '/support'
              ? pathname === href
              : pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                active
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <Icon size={16} />
              {label}
              {active && <ChevronRight size={14} className="ml-auto opacity-60" />}
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="border-t px-2 py-3 space-y-0.5">
        {variant === 'admin' && (
          <Link
            href="/support"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <HeadphonesIcon size={16} />
            Поддержка
          </Link>
        )}
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
        >
          <LogOut size={16} />
          Выйти
        </button>
      </div>
    </aside>
  )
}
