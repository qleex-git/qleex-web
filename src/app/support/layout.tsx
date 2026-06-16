'use client'

import { useEffect } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'
import { buildLocalAuthUrl } from '@/lib/urls'
import { AdminSidebar } from '@/components/admin/AdminSidebar'
import { AdminBottomNav } from '@/components/admin/AdminBottomNav'
import { canAccessSupport } from '@/lib/permissions'
import { AccessDenied } from '@/components/admin/AccessDenied'

export default function SupportLayout({ children }: { children: React.ReactNode }) {
  // See AdminLayout note: must wait for `refreshing` to settle before deciding
  // to bounce to /auth, or every F5 logs returning support users out.
  const { user, accessToken, hydrated, refreshing, sessionStatus } = useAuthStore()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  useEffect(() => {
    // `degraded` = a transient refresh failure the recovery loop is still
    // retrying; treat it like `refreshing` (wait, don't bounce a valid session).
    if (!hydrated || refreshing || sessionStatus === 'degraded') return
    if (!accessToken) {
      // See AdminLayout: child effects run before Providers flips `refreshing`,
      // so a persisted `user` with no AT means the silent refresh is pending —
      // wait instead of bouncing a valid session to /auth.
      if (user) return
      // Preserve full path + query as returnTo (see AdminLayout).
      const search = searchParams.toString()
      const returnTo = search ? `${pathname}?${search}` : pathname
      router.replace(buildLocalAuthUrl(returnTo, 'support'))
      return
    }
    if (user && !canAccessSupport(user.role)) { router.replace('/'); return }
  }, [hydrated, refreshing, sessionStatus, accessToken, user, router, pathname, searchParams])

  if (!hydrated || refreshing || sessionStatus === 'degraded' || !accessToken) return null
  if (user && !canAccessSupport(user.role)) return <AccessDenied />

  return (
    <div className="flex min-h-[100dvh] overflow-hidden bg-surface-base">
      <AdminSidebar variant="support" />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-5 py-6 pb-[calc(var(--bottom-nav-h)+var(--sai-bottom)+1rem)] sm:px-8 md:py-8 md:pb-8">
          {children}
        </div>
      </main>
      <AdminBottomNav variant="support" />
    </div>
  )
}
