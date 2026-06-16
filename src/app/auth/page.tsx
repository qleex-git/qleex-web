'use client'

// /auth — staff-only route.
//
// 2026-05-23: the client `/auth` page (qleex-id flow with phone/email/Telegram
// OTP steps) was retired. Clients now log in via inline modals from every
// page (booking flow, profile, etc.) using the shared useAuthFlow hook.
// Middleware redirects client/dev visits of /auth to `/` via the
// `client-auth-removed` rule in routes.ts; this component handles the
// defence-in-depth case where the middleware bypass happens (e.g., during
// SSG/test rendering or future routing changes).
//
// Staff subdomains (master / admin / support) still use this route — each
// renders its own dedicated auth page component.

import { Suspense, useEffect, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useHostContext } from '@/hooks/useHostContext'
import { useAuthStore } from '@/stores/auth'
import { sanitizeReturnTo } from '@/lib/routes'
import type { HostContext } from '@/lib/routes'
import { canAccessAdmin, canAccessMaster, canAccessSupport } from '@/lib/permissions'
import { getDefaultRedirect } from './utils'
import { MasterAuthPage } from '@/features/auth/MasterAuthPage'
import { AdminAuthPage } from '@/features/auth/AdminAuthPage'
import { SupportAuthPage } from '@/features/auth/SupportAuthPage'

function AuthInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const ctx = useHostContext()
  const rawReturnTo = searchParams.get('returnTo')
  const rawFrom = searchParams.get('from')
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const userRole = useAuthStore((s) => s.user?.role)
  const hydrated = useAuthStore((s) => s.hydrated)
  const refreshing = useAuthStore((s) => s.refreshing)
  const sessionStatus = useAuthStore((s) => s.sessionStatus)

  // Compute the sanitized returnTo even for client/dev (cheap useMemo) so
  // hook order stays stable across ctx values per Rules of Hooks.
  const returnTo = useMemo(() => {
    const defaultRedirect = getDefaultRedirect(ctx)
    const hostForSanitize: Exclude<HostContext, 'dev' | 'unknown'> =
      ctx !== 'dev' && ctx !== 'unknown'
        ? ctx as Exclude<HostContext, 'dev' | 'unknown'>
        : 'client'
    return sanitizeReturnTo(rawReturnTo ?? rawFrom, defaultRedirect, hostForSanitize)
  }, [rawReturnTo, rawFrom, ctx])

  // Defence: if middleware didn't redirect (or ctx hydrates to client/dev
  // post-mount), bounce to home. Middleware should make this unreachable
  // in production.
  useEffect(() => {
    if (ctx === 'client' || ctx === 'dev') {
      router.replace('/')
    }
  }, [ctx, router])

  // Already-authenticated staff hitting /auth → send them straight to their
  // cabinet instead of re-showing the login form. Wait for hydration + the
  // silent refresh to settle so a returning user isn't bounced mid-rehydrate.
  // Skip while `degraded` (transient refresh failure, recovery pending): the
  // target cabinet's layout would render blank until the AT lands — keep the
  // user on /auth until recovery succeeds (→ authenticated) or fails (→ anonymous).
  //
  // CRITICAL: only redirect when the session's ROLE belongs on THIS surface.
  // Without the role check a session that reached the wrong subdomain would be
  // auto-forwarded into a cabinet it can't use — the visible half of the
  // cross-surface bleed. Host-only cookies should keep foreign sessions off this
  // host entirely; this is defence-in-depth on top.
  useEffect(() => {
    if (!(hydrated && !refreshing && sessionStatus !== 'degraded' && isAuthenticated && ctx !== 'client' && ctx !== 'dev')) return
    const role = userRole ?? ''
    const fitsSurface =
      (ctx === 'master' && canAccessMaster(role)) ||
      (ctx === 'admin' && canAccessAdmin(role)) ||
      (ctx === 'support' && canAccessSupport(role))
    if (fitsSurface) router.replace(returnTo)
  }, [hydrated, refreshing, sessionStatus, isAuthenticated, userRole, ctx, returnTo, router])

  if (ctx === 'master') return <MasterAuthPage registrationContext="MASTER" returnTo={returnTo} />
  if (ctx === 'admin') return <AdminAuthPage returnTo={returnTo} />
  if (ctx === 'support') return <SupportAuthPage returnTo={returnTo} />

  // client / dev / unknown — render nothing while the effect redirects.
  return null
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-surface-base" />}>
      <AuthInner />
    </Suspense>
  )
}
