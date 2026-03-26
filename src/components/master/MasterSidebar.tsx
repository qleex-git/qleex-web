'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  CalendarDays,
  Briefcase,
  Clock,
  ImageIcon,
  LogOut,
  ChevronRight,
  User,
  Crown,
  Building2,
  Search,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'next/navigation'
import { useHostContext } from '@/hooks/useHostContext'
import { toCtxPath } from '@/lib/urls'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'

interface NavItem {
  href: string
  icon: React.ElementType
  label: string
}

const MASTER_SHORT_PATHS: NavItem[] = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
  { href: '/bookings', icon: CalendarDays, label: 'Записи' },
  { href: '/clients', icon: Users, label: 'Клиенты' },
  { href: '/profile', icon: User, label: 'Профиль' },
  { href: '/services', icon: Briefcase, label: 'Услуги' },
  { href: '/schedule', icon: Clock, label: 'Расписание' },
  { href: '/portfolio', icon: ImageIcon, label: 'Портфолио' },
  { href: '/reviews', icon: Star, label: 'Отзывы' },
  { href: '/analytics', icon: TrendingUp, label: 'Аналитика' },
  { href: '/subscription', icon: Crown, label: 'Подписка' },
  { href: '/salon', icon: Building2, label: 'Салон' },
]

export function MasterSidebar() {
  const pathname = usePathname()
  const { logout } = useAuthStore()
  const router = useRouter()
  const ctx = useHostContext()

  const masterNav = MASTER_SHORT_PATHS.map(item => ({
    ...item,
    href: toCtxPath('master', item.href, ctx),
  }))

  function handleLogout() {
    logout()
    router.replace('/auth')
  }

  return (
    <aside className="hidden md:flex h-full w-56 shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      {/* Logo */}
      <div className="flex h-14 items-center gap-2 border-b border-sidebar-border px-4">
        <span className="text-lg font-bold font-display text-sidebar-foreground">Qleex</span>
        <span className="text-xs font-semibold rounded-md bg-sidebar-accent px-1.5 py-0.5 text-sidebar-primary">
          Мастер
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-0.5 px-2 py-3">
        {masterNav.map(({ href, icon: Icon, label }) => {
          const active = pathname === href || (href !== masterNav[0].href && pathname.startsWith(href))
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-[--duration-micro]',
                active
                  ? 'bg-sidebar-primary/10 text-sidebar-primary'
                  : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground'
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
      <div className="border-t border-sidebar-border px-2 py-3 space-y-0.5">
        <CrossDomainLink
          targetCtx="client"
          path="/masters"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors duration-[--duration-micro]"
        >
          <Search size={16} />
          Каталог
        </CrossDomainLink>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/70 hover:bg-destructive/10 hover:text-destructive transition-colors duration-[--duration-micro]"
        >
          <LogOut size={16} />
          Выйти
        </button>
      </div>
    </aside>
  )
}
