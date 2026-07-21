'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { toCtxPath } from '@/lib/urls'
import { useHostContext } from '@/hooks/useHostContext'
import { useAuthStore } from '@/stores/auth'
import { PendingDeletionBanner } from '@/components/shared/PendingDeletionBanner'

const TABS = [
  { short: '/profile', label: 'Профиль', exact: true },
  { short: '/profile/security', label: 'Безопасность', exact: false },
  { short: '/profile/notifications', label: 'Уведомления', exact: false },
  { short: '/profile/privacy', label: 'Приватность', exact: false },
]

/**
 * Master settings cabinet — the single "Профиль" sidebar entry opens a 4-tab area
 * (Booksy/Fresha-style): public profile · security · notifications · privacy. The tab nav +
 * account-level pending-deletion banner are shared chrome; each tab is its own sub-route page.
 */
export default function MasterProfileLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const ctx = useHostContext()
  const user = useAuthStore((s) => s.user)
  const resolve = (short: string) => toCtxPath('master', short, ctx)

  return (
    <div className="space-y-5">
      {user && <PendingDeletionBanner user={user} />}

      <div className="sticky top-0 z-10 -mx-5 bg-surface-base/95 px-5 pb-3 pt-1 backdrop-blur sm:-mx-8 sm:px-8 md:mx-0 md:px-0">
        <h1 className="font-display text-2xl font-bold text-foreground">Мой профиль</h1>
        <nav className="mt-3 flex gap-1 overflow-x-auto rounded-xl bg-surface-tinted p-1 scrollbar-none">
          {TABS.map((tab) => {
            const href = resolve(tab.short)
            const active = tab.exact ? pathname === href : pathname.startsWith(href)
            return (
              <Link
                key={tab.short}
                href={href}
                className={cn(
                  // M4: px-3 py-1.5 alone is a ~32px pill. Touch pointers get
                  // the 44px floor; mouse keeps the compact desktop pill.
                  'inline-flex items-center whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-all',
                  '[@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-4',
                  active ? 'bg-surface-base text-foreground shadow-sm' : 'text-text-muted hover:text-foreground',
                )}
              >
                {tab.label}
              </Link>
            )
          })}
        </nav>
      </div>

      {children}
    </div>
  )
}
