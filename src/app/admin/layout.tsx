'use client'

import { useEffect } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'
import { buildLocalAuthUrl } from '@/lib/urls'
import { AdminSidebar } from '@/components/admin/AdminSidebar'
import { AdminBottomNav } from '@/components/admin/AdminBottomNav'
import { canAccessAdmin } from '@/lib/permissions'
import { AccessDenied } from '@/components/admin/AccessDenied'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  // `refreshing` is set true by Providers' on-load silent refresh (RT cookie
  // → AT). Without waiting for it, the F5 sequence on a returning admin is:
  // hydrate → no AT in memory yet → this effect fires → redirect to /auth
  // before the cookie-driven refresh can land the AT. Same reload-race the
  // useRequireAuth guard was hardened against in 4b1fc19 — apply the same
  // wait here, otherwise admin/support/master subdomains log everyone out
  // on every reload.
  const { user, accessToken, hydrated, refreshing, sessionStatus } = useAuthStore()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  useEffect(() => {
    // `degraded` = a transient refresh failure the recovery loop is still
    // retrying; treat it like `refreshing` (wait, don't bounce a valid session).
    if (!hydrated || refreshing || sessionStatus === 'degraded') return
    if (!accessToken) {
      // `refreshing` alone is not enough: child effects run before the parent
      // Providers effect that flips `refreshing` true, so on the post-hydration
      // commit this fires while `refreshing` is still false. A persisted `user`
      // with no AT means that silent refresh is about to run — wait for it
      // rather than bounce a valid session to /auth. On refresh failure
      // Providers.logout() clears `user`, so this re-runs and falls through to
      // the redirect. Mirrors the `if (user) return` guard in useRequireAuth.
      if (user) return
      // Preserve the full path + query as returnTo so post-auth lands the admin
      // back on the exact filtered sub-page (e.g. /admin/users?status=pending),
      // not the bare path.
      const search = searchParams.toString()
      const returnTo = search ? `${pathname}?${search}` : pathname
      router.replace(buildLocalAuthUrl(returnTo, 'admin'))
      return
    }
    if (user && !canAccessAdmin(user.role)) { router.replace('/'); return }
  }, [hydrated, refreshing, sessionStatus, accessToken, user, router, pathname, searchParams])

  if (!hydrated || refreshing || sessionStatus === 'degraded' || !accessToken) return null
  if (user && !canAccessAdmin(user.role)) return <AccessDenied />

  return (
    <div className="flex min-h-[100dvh] overflow-hidden bg-surface-base">
      <AdminSidebar variant="admin" />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl px-4 py-4 pb-[calc(var(--bottom-nav-h)+var(--sai-bottom)+1rem)] md:px-6 md:py-6 md:pb-6">
          {children}
        </div>
      </main>
      <AdminBottomNav variant="admin" />
    </div>
  )
}
