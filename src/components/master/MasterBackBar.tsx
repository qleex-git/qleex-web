'use client'

import { usePathname, useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

// Bottom-nav root destinations — no back affordance there (they are the tabs).
// usePathname() returns the SHORT path on the master host (`/calendar`) but the
// prefixed path on dev (`/master/calendar`), so normalise before matching.
const ROOTS = new Set(['/', '/calendar', '/bookings', '/chats', '/clients', '/dashboard'])

function isRoot(pathname: string): boolean {
  const short = pathname.startsWith('/master') ? pathname.slice('/master'.length) || '/' : pathname
  return ROOTS.has(short)
}

/**
 * Mobile-only in-app back affordance for the master cabinet. The master area has
 * no top chrome on web (sidebar is desktop-only, bottom nav has no back), so deep
 * sub-pages had to rely on the OS/browser back button. This gives every non-root
 * master page a consistent, thumb-reachable 44px back control — the master
 * counterpart to the client's ClientMobileHeader. Hidden on the bottom-nav roots
 * and on desktop (`md:hidden`); Telegram Mini App uses its native back button
 * (useTMABackButton), so the layout renders this only when `!isTMA`.
 */
export function MasterBackBar() {
  const pathname = usePathname()
  const router = useRouter()

  if (isRoot(pathname)) return null

  const goBack = () => {
    // Prefer real history (came from within the app); fall back to the dashboard
    // when landed directly (deep link / refresh) so back never dead-ends.
    if (typeof window !== 'undefined' && window.history.length > 1) router.back()
    else router.push('/master/dashboard')
  }

  return (
    <div className="sticky top-0 z-20 border-b border-border/60 bg-surface-base/85 pt-[var(--sai-top)] backdrop-blur md:hidden">
      <button
        type="button"
        onClick={goBack}
        aria-label="Назад"
        className="flex h-11 items-center gap-0.5 pl-2 pr-4 text-[15px] font-medium text-foreground transition-transform active:scale-[0.97]"
      >
        <ArrowLeft size={20} aria-hidden />
        Назад
      </button>
    </div>
  )
}
