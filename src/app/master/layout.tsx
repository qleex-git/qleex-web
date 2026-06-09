'use client'

import { useEffect } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'
import { buildLocalAuthUrl } from '@/lib/urls'
import { MasterSidebar } from '@/components/master/MasterSidebar'
import { MasterBottomNav } from '@/components/master/MasterBottomNav'
import { EmailVerificationBanner } from '@/components/master/EmailVerificationBanner'
import { useTMA } from '@/hooks/useTelegramApp'

export default function MasterLayout({ children }: { children: React.ReactNode }) {
  // See AdminLayout note: must wait for `refreshing` to settle before deciding
  // to bounce to /auth, or every F5 logs returning master users out.
  const { user, accessToken, hydrated, refreshing } = useAuthStore()
  const { isTMA } = useTMA()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  // Public master pages — skip auth, render without chrome.
  // We check BOTH the internal rewrite target (/master/help, /master/about)
  // AND the public-facing path (/help, /about) because Next.js'
  // usePathname() returns the URL the user actually visited; under our
  // host-based rewrite it's /help, /about, while server-side files live
  // under /master/help, /master/about. Either form is valid.
  const isPublicPage =
    pathname === '/help' ||
    pathname === '/about' ||
    pathname === '/master/help' ||
    pathname === '/master/about'

  // Onboarding is a focused full-screen wizard: requires auth (so the gate below
  // still applies) but renders WITHOUT the sidebar/bottom-nav chrome.
  const isFocusPage =
    pathname === '/onboarding' || pathname === '/master/onboarding'

  useEffect(() => {
    if (isPublicPage || !hydrated || refreshing) return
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
    if (user && user.role !== 'MASTER' && user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
      router.replace('/')
    }
  }, [hydrated, refreshing, accessToken, user, router, pathname, searchParams, isPublicPage])

  if (isPublicPage) return <>{children}</>

  if (!hydrated || refreshing || !accessToken || !user || (user.role !== 'MASTER' && user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN')) return null

  // Authed but chromeless — the onboarding wizard owns the full screen.
  if (isFocusPage) return <>{children}</>

  return (
    <div className="flex min-h-[100dvh] overflow-hidden bg-surface-base">
      {!isTMA && <MasterSidebar />}
      <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto outline-none">
        <div className="mx-auto max-w-6xl px-5 py-6 pb-[calc(var(--bottom-nav-h)+var(--sai-bottom)+1rem)] sm:px-8 md:py-8 md:pb-8">
          <EmailVerificationBanner />
          {children}
        </div>
      </main>
      {!isTMA && <MasterBottomNav />}
    </div>
  )
}
