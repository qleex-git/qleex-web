'use client'

import { useCallback } from 'react'
import { Bell, CalendarDays, Heart, HelpCircle, Info, LayoutGrid, LogIn, MessageSquare, Search, Store, User } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { useAuthSheetStore } from '@/stores/auth-sheet'
import { BottomNavShell, type NavItem } from '@/components/shared/BottomNavShell'
import { useUnreadCount } from '@/hooks/useNotifications'
import { useChatUnreadTotal } from '@/hooks/useChatInbox'
import { getClientNavModel, type ClientNavTab } from '@/lib/routes'

// href → icon. Lives here (not in routes.ts) because routes.ts is imported by
// the edge middleware and must stay React-free.
const ICONS: Record<string, React.ElementType> = {
  '/masters': Search,
  '/salons': Store,
  '/categories': LayoutGrid,
  '/help-center': HelpCircle,
  '/about': Info,
  // No '/reviews' entry on purpose: the public review wall is deliberately unlinked from
  // the client nav (product decision 2026-07-21 — review volume not yet sufficient), so an
  // icon here would be dead config. Re-add `'/reviews': Star` together with the nav entry
  // in routes.ts if/when the showcase is exposed.
  '/bookings': CalendarDays,
  '/chats': MessageSquare,
  '/favorites': Heart,
  '/notifications': Bell,
  '/profile': User,
}

function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname.startsWith(href)
}

export function BottomNav() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const openAuth = useAuthSheetStore((s) => s.openAuth)
  const { data: unread } = useUnreadCount(isAuthenticated)
  const { data: chatUnread } = useChatUnreadTotal(isAuthenticated)

  // 4 primary tabs + «Ещё», state-aware: anon gets a browse-first public row,
  // authenticated gets the full set (audit #3). Driven by routes.ts.
  const model = getClientNavModel(isAuthenticated)

  const badgeFor = (href: string): number | undefined => {
    if (href === '/chats') return chatUnread ?? 0
    if (href === '/notifications') return unread ?? 0
    return undefined
  }

  const toNavItem = (t: ClientNavTab): NavItem => ({
    href: t.href,
    icon: ICONS[t.href] ?? Search,
    label: t.label,
    badge: badgeFor(t.href),
  })

  // Belt-and-suspenders: the anon model lists only public destinations, but if
  // a gated tab is ever reached while signed out, intercept the tap into the
  // auth sheet rather than dropping the visitor onto a login wall.
  const handleInterceptClick = useCallback(
    (href: string, e: React.MouseEvent) => {
      if (isAuthenticated) return
      const tab = [...model.primary, ...model.more].find((t) => t.href === href)
      if (tab?.requiresAuth) {
        e.preventDefault()
        openAuth()
      }
    },
    [isAuthenticated, openAuth, model],
  )

  const items = model.primary.map(toNavItem)
  const moreItems = model.more.map(toNavItem)

  return (
    <BottomNavShell
      items={items}
      moreItems={moreItems}
      // Notifications live in «Ещё» when signed in → surface its unread there.
      moreBadge={isAuthenticated ? (unread ?? 0) : 0}
      moreExtra={
        isAuthenticated ? undefined : (close) => (
          <button
            type="button"
            onClick={() => { close(); openAuth() }}
            aria-label="Войти или зарегистрироваться"
            className="mt-1 flex w-full items-center gap-3 rounded-xl bg-primary px-3 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <LogIn size={18} />
            Войти или зарегистрироваться
          </button>
        )
      }
      ariaLabel="Навигация"
      isActive={isActive}
      onInterceptClick={handleInterceptClick}
    />
  )
}
