'use client'

import { useEffect } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'
import { buildLocalAuthUrl } from '@/lib/urls'
import { MasterSidebar } from '@/components/master/MasterSidebar'
import { MasterBottomNav } from '@/components/master/MasterBottomNav'
import { MasterBackBar } from '@/components/master/MasterBackBar'
import { MasterAppBadge } from '@/components/shared/AppBadge'
import { CommandPalette } from '@/components/master/CommandPalette'
import { EmailVerificationBanner } from '@/components/master/EmailVerificationBanner'
import { MasterModerationAlert } from '@/components/master/MasterModerationAlert'
import { useTMA } from '@/hooks/useTelegramApp'
import { useTMABackButton } from '@/hooks/useTMABackButton'
import { canAccessMaster } from '@/lib/permissions'

export default function MasterLayout({ children }: { children: React.ReactNode }) {
  // See AdminLayout note: must wait for `refreshing` to settle before deciding
  // to bounce to /auth, or every F5 logs returning master users out.
  const { user, accessToken, hydrated, refreshing, sessionStatus } = useAuthStore()
  const { isTMA } = useTMA()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  // TMA navigation (audit #8): in Telegram Mini App mode the master area renders
  // without the sidebar / bottom-nav web chrome, so it had no back/navigation at
  // all. Wire the Telegram back button ONCE here — the hook is a no-op outside
  // TMA and, inside it, shows the native back button on sub-pages (hidden on the
  // dashboard root) and drives router.back(). Centralized so all 30 master pages
  // get it without per-page edits.
  useTMABackButton()

  // Public master pages — skip auth, render without chrome.
  // We check BOTH the internal rewrite target (/master/help) AND the
  // public-facing path (/help) because Next.js' usePathname() returns the URL
  // the user actually visited; under our host-based rewrite it's /help, while
  // server-side files live under /master/help. Either form is valid.
  // (/about retired — the master landing moved to qleex.com/business.)
  const isPublicPage =
    pathname === '/help' ||
    pathname === '/master/help'

  // Onboarding is a focused full-screen wizard: requires auth (so the gate below
  // still applies) but renders WITHOUT the sidebar/bottom-nav chrome.
  const isFocusPage =
    pathname === '/onboarding' || pathname === '/master/onboarding'

  useEffect(() => {
    // `degraded` = a transient refresh failure the recovery loop is still
    // retrying; treat it like `refreshing` (wait, don't bounce a valid session).
    if (isPublicPage || !hydrated || refreshing || sessionStatus === 'degraded') return
    if (!accessToken) {
      // See AdminLayout: child effects run before Providers flips `refreshing`,
      // so a persisted `user` with no AT means the silent refresh is pending —
      // wait instead of bouncing a valid session to /auth.
      if (user) return
      // Preserve full path + query as returnTo (see AdminLayout).
      const search = searchParams.toString()
      const returnTo = search ? `${pathname}?${search}` : pathname
      router.replace(buildLocalAuthUrl(returnTo, 'master'))
      return
    }
    // Strict surface isolation: master.qleex.com admits ONLY the MASTER role.
    // Staff (admin/support) must log in on their own subdomain — host-only
    // session cookies already prevent a staff session reaching this host.
    if (user && !canAccessMaster(user.role)) {
      router.replace('/')
    }
  }, [hydrated, refreshing, sessionStatus, accessToken, user, router, pathname, searchParams, isPublicPage])

  if (isPublicPage) return <>{children}</>

  if (!hydrated || refreshing || sessionStatus === 'degraded' || !accessToken || !user || !canAccessMaster(user.role)) return null

  // Authed but chromeless — the onboarding wizard owns the full screen.
  if (isFocusPage) return <>{children}</>

  return (
    <div className="flex min-h-[100dvh] overflow-hidden bg-surface-base">
      {!isTMA && <MasterSidebar />}
      {!isTMA && <CommandPalette />}
      <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto outline-none">
        {!isTMA && <MasterBackBar />}
        <div className="mx-auto max-w-6xl px-5 py-6 pb-[calc(var(--bottom-nav-h)+var(--sai-bottom)+1rem)] sm:px-8 md:py-8 md:pb-8">
          {/* Profile-offline alert (rejected/blocked) sits above everything on every master page. */}
          <MasterModerationAlert />
          <EmailVerificationBanner />
          {children}
        </div>
      </main>
      {!isTMA && <MasterBottomNav />}
      <MasterAppBadge />
    </div>
  )
}
