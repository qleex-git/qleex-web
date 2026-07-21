'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import axios from 'axios'
import { ThemeProvider } from 'next-themes'
import * as Sentry from '@sentry/nextjs'
import { Toaster } from '@/components/ui/sonner'
import { ConsentProvider } from '@/components/consent/ConsentProvider'
import { ConsentGatedAnalytics } from '@/components/consent/ConsentGatedAnalytics'
import { ConsentBanner } from '@/components/consent/ConsentBanner'
import { MotionProvider } from '@/components/shared/MotionProvider'
import { AuthSheetHost } from '@/components/auth/AuthSheetHost'
import { ChatRealtimeMount } from '@/components/shared/ChatRealtimeMount'
import { ReferralCaptureMount } from '@/components/shared/ReferralCaptureMount'
import { ThemeColorSync } from '@/components/shared/ThemeColorSync'
import { ReacceptanceModal } from '@/components/legal/ReacceptanceModal'
import { track } from '@/lib/analytics'
import { HostContextProvider } from '@/hooks/useHostContext'
import { TMAProvider, useTMA } from '@/hooks/useTelegramApp'
import { registerServiceWorker } from '@/lib/sw-register'
import { installChunkReloadGuard } from '@/lib/chunk-reload-guard'
import { refreshSession, subscribeToTokenBroadcast } from '@/lib/auth-session'
import { authApi } from '@/lib/api/auth'
import { Suspense, useEffect, useRef, useState } from 'react'
import { useAuthStore } from '@/stores/auth'
import type { HostContext } from '@/lib/routes'

// Backoff schedule for the degraded-state recovery loop (ms). Capped at 30s so a
// long outage doesn't hammer the BFF; the last value repeats. Mirrors the
// Supabase gotrue-js token-refresh recovery model.
const RECOVERY_BACKOFF_MS = [1_000, 2_000, 4_000, 8_000, 16_000, 30_000]

// Revalidate the persisted user after a successful (re)fresh. We already hold a
// live AT, so a whoami failure is revalidation noise — keep the persisted user
// and stay authenticated UNLESS the axios interceptor already determined the
// session is dead and logged us out (sessionStatus → 'anonymous').
async function revalidateUser(): Promise<void> {
  try {
    const me = (await authApi.whoami()).data.data
    // A logout (explicit / sibling-tab broadcast / forceLogout) may have raced
    // the whoami round-trip. Only apply the user if we're STILL authenticated —
    // never resurrect a session that ended while whoami was in flight.
    if (me && useAuthStore.getState().sessionStatus === 'authenticated') {
      useAuthStore.getState().setUser(me)
    }
  } catch (e: unknown) {
    if (useAuthStore.getState().sessionStatus !== 'anonymous') {
      Sentry.captureException(e)
    }
  }
}

// Apply a freshly refreshed access token, then revalidate the user. setAccessToken
// flips sessionStatus → 'authenticated' and makes the token available to the
// axios request-gate, so it must run before whoami.
async function applyRefreshedSession(accessToken: string): Promise<void> {
  useAuthStore.getState().setAccessToken(accessToken)
  await revalidateUser()
}

// Theme boundary — must live UNDER TMAProvider so it can read `isTMA`.
// Normal web: system-aware light/dark with a user toggle (next-themes writes
// the `.dark` class the semantic tokens key off). Inside a Telegram Mini App
// the theme is driven by Telegram's own params (globals.css `[data-tma]`), so
// we force `light` there — this keeps the `.dark` class off the html in TMA,
// making that surface identical to its pre-dark-mode behaviour (no regression).
function ThemeBoundary({ children }: { children: React.ReactNode }) {
  const { isTMA } = useTMA()
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      forcedTheme={isTMA === true ? 'light' : undefined}
    >
      {children}
    </ThemeProvider>
  )
}

export function Providers({
  children,
  hostContext = 'dev',
  gaId,
  nonce,
}: {
  children: React.ReactNode
  hostContext?: HostContext
  gaId?: string
  nonce?: string
}) {
  const isClientHost = hostContext === 'client' || hostContext === 'dev'

  useEffect(() => {
    registerServiceWorker()
    // Auto-recover the blank-page-after-deploy case (stale code-split chunk →
    // ChunkLoadError) with a one-shot hard reload.
    installChunkReloadGuard()
  }, [])

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            // Never retry a 4xx — they don't get better by repeating. Retrying a
            // 429 (RATE_LIMITED) is actively harmful: the master dashboard fans
            // out 5 queries, and retrying each amplifies a rate-limit blip into a
            // self-sustaining storm (~21 req/s seen in a prod HAR). A cancelled
            // request (axios CanceledError — emitted when the request gate aborts
            // a tokenless authed call) must not retry either; the session is gone.
            // 5xx still gets one retry (transient backend blip).
            retry: (failureCount, error) => {
              if (axios.isCancel(error)) return false
              const status = axios.isAxiosError(error) ? error.response?.status : undefined
              if (status !== undefined && status >= 400 && status < 500) return false
              return failureCount < 1
            },
          },
        },
      })
  )

  // Silent refresh: on page load, if user is persisted but no AT in memory,
  // exchange the HttpOnly RT cookie for a fresh access token.
  //
  // `refreshing` is set for the whole bootstrap (refresh + whoami) so the
  // `useRequireAuth` guard waits instead of bouncing to login before the AT is
  // restored — the reload race that logged users out on F5.
  const hydrated = useAuthStore((s) => s.hydrated)
  // Key the one-shot bootstrap off `bootstrapPending` (set at rehydration for a
  // persisted user), NOT off `accessToken`: the axios request-gate runs from
  // child effects (which fire before this parent effect) and may have already
  // restored the AT — keying off the token would then SKIP the whoami
  // revalidation on F5. The gate never touches `bootstrapPending`, so this still
  // fires exactly once per reload; a fresh login doesn't set the flag, so no
  // redundant post-login refresh.
  const bootstrapPending = useAuthStore((s) => s.bootstrapPending)
  const refreshedRef = useRef(false)
  useEffect(() => {
    if (!hydrated || !bootstrapPending || refreshedRef.current) return
    refreshedRef.current = true
    const store = useAuthStore.getState()
    store.setRefreshing(true)
    ;(async () => {
      try {
        // Reuse the AT if the gate already restored it (no redundant rotation);
        // otherwise perform the silent refresh ourselves. Either way, revalidate.
        const existing = useAuthStore.getState().accessToken
        const outcome = existing
          ? ({ status: 'ok', accessToken: existing } as const)
          : await refreshSession()
        // Respect a logout that fired WHILE the refresh was in flight — it clears
        // bootstrapPending. Without this guard, the branches below could silently
        // resurrect the session the user just ended.
        if (!useAuthStore.getState().bootstrapPending) return
        if (outcome.status === 'ok') {
          await applyRefreshedSession(outcome.accessToken)
        } else if (outcome.status === 'definitive') {
          // RT genuinely dead (expired / reuse / device-mismatch) — logout clears
          // the cookie + state. Emit the termination reason FIRST (this is the
          // reload-logout the user reports; the reason pins which layer fired).
          track('auth_session_terminated', {
            trigger: 'bootstrap',
            reason: outcome.reason ?? 'definitive',
            surface: typeof location !== 'undefined' ? location.hostname : 'ssr',
          })
          // `surface_mismatch` — the RT lives on another surface and stays valid there;
          // clear local state only (see axios.forceLogout for the full rationale).
          store.logout({ keepCookie: outcome.reason === 'surface_mismatch' })
        } else {
          // Transient (backend 5xx / network / timeout / rate-limit / circuit-open).
          // The RT is intact — do NOT logout or delete the cookie. Enter `degraded`;
          // the recovery effect below restores the AT when the backend recovers.
          store.setSessionDegraded()
        }
      } catch (e: unknown) {
        // refreshSession is contracted not to throw; a throw here is a regression.
        // Fall back to `degraded` (keep the session, let recovery retry) rather
        // than the old logout — never destroy a valid session over a client bug.
        Sentry.captureException(e)
        if (useAuthStore.getState().bootstrapPending) useAuthStore.getState().setSessionDegraded()
      } finally {
        const s = useAuthStore.getState()
        s.setRefreshing(false)
        s.setBootstrapPending(false) // bootstrap done — don't re-run
        // SLI: ~1 bootstrap refresh per load for returning users; outcome should
        // be overwhelmingly 'authenticated'. A spike in 'anonymous' = dead sessions;
        // a spike in 'degraded' = backend/RT transient failures.
        track('auth_bootstrap', { outcome: s.sessionStatus })
      }
    })()
  }, [hydrated, bootstrapPending])

  // Recovery loop for the `degraded` end-state (transient bootstrap failure):
  // bounded exponential backoff + immediate retry on `online`/`visibilitychange`.
  // Each attempt is short-circuited if the gate/broadcast already restored the AT,
  // and goes through refreshSession's Web Lock so rotations never overlap (which
  // would trip the backend's reuse-detection → whole-family revoke). Industry
  // pattern: Supabase gotrue-js PR #278.
  const sessionStatus = useAuthStore((s) => s.sessionStatus)
  useEffect(() => {
    if (sessionStatus !== 'degraded') return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let attempt = 0

    const attemptRecovery = async () => {
      if (cancelled) return
      const s = useAuthStore.getState()
      if (s.accessToken || s.sessionStatus !== 'degraded') return // already healed
      const outcome = await refreshSession()
      if (cancelled) return
      if (outcome.status === 'ok') {
        // Stale queries that errored during the outage are re-fired by the
        // degraded→authenticated transition effect below (covers this timer-driven
        // heal AND a sibling-tab broadcast heal).
        await applyRefreshedSession(outcome.accessToken)
      } else if (outcome.status === 'definitive') {
        track('auth_session_terminated', {
          trigger: 'recovery',
          reason: outcome.reason ?? 'definitive',
          surface: typeof location !== 'undefined' ? location.hostname : 'ssr',
        })
        useAuthStore.getState().logout({ keepCookie: outcome.reason === 'surface_mismatch' })
      } else {
        scheduleNext() // still transient — back off and retry
      }
    }

    const scheduleNext = () => {
      if (cancelled) return
      const delay = RECOVERY_BACKOFF_MS[Math.min(attempt, RECOVERY_BACKOFF_MS.length - 1)]
      attempt += 1
      timer = setTimeout(() => { void attemptRecovery() }, delay)
    }

    const onOnline = () => { void attemptRecovery() }
    const onVisible = () => { if (document.visibilityState === 'visible') void attemptRecovery() }
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisible)
    scheduleNext() // first attempt after the initial backoff

    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [sessionStatus])

  // Re-fire queries that errored during a `degraded` outage once the session
  // heals. Fires on the degraded→authenticated edge — covers both the recovery
  // loop and a sibling-tab broadcast heal (which the bootstrapPending invalidate
  // effect, keyed on a different edge, doesn't).
  const prevSessionStatus = useRef(sessionStatus)
  useEffect(() => {
    if (prevSessionStatus.current === 'degraded' && sessionStatus === 'authenticated') {
      void queryClient.invalidateQueries()
    }
    prevSessionStatus.current = sessionStatus
  }, [sessionStatus, queryClient])

  // Keep this tab's in-memory AT in sync when ANOTHER tab refreshes (the Web-
  // Lock leader broadcasts the rotated AT). Avoids a redundant refresh here and
  // prevents the reload-race redirect when a sibling tab already restored auth.
  useEffect(() => {
    return subscribeToTokenBroadcast((accessToken) => {
      useAuthStore.getState().setAccessToken(accessToken)
    })
  }, [])

  // Clear React Query cache on logout to prevent PII leakage on shared devices
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const prevAuth = useRef(isAuthenticated)
  useEffect(() => {
    if (prevAuth.current && !isAuthenticated) {
      queryClient.clear()
    }
    prevAuth.current = isAuthenticated
  }, [isAuthenticated, queryClient])

  // Revalidate once the bootstrap finishes authenticated. An authed query fired
  // during the tokenless bootstrap window is rejected by the axios request-gate
  // with a retryable error; React Query gives it a single retry (~1s), which a
  // slow bootstrap (refresh + whoami) can outlast — leaving the query stale on a
  // page that doesn't remount. Invalidating on the bootstrapPending true→false
  // edge (with a token present) re-fires those queries exactly once.
  const bootstrapPendingForRevalidate = useAuthStore((s) => s.bootstrapPending)
  const prevBootstrapPending = useRef(bootstrapPendingForRevalidate)
  useEffect(() => {
    if (prevBootstrapPending.current && !bootstrapPendingForRevalidate && useAuthStore.getState().accessToken) {
      void queryClient.invalidateQueries()
    }
    prevBootstrapPending.current = bootstrapPendingForRevalidate
  }, [bootstrapPendingForRevalidate, queryClient])

  return (
    <TMAProvider>
      <HostContextProvider value={hostContext}>
        <QueryClientProvider client={queryClient}>
          <ThemeBoundary>
            <Suspense>
              <MotionProvider>
                {isClientHost ? (
                  <ConsentProvider>
                    <ConsentGatedAnalytics gaId={gaId} nonce={nonce}>
                      {children}
                    </ConsentGatedAnalytics>
                  </ConsentProvider>
                ) : (
                  children
                )}
              </MotionProvider>
            </Suspense>
            {isClientHost && <ConsentBanner />}
            <ThemeColorSync />
            <AuthSheetHost />
            <ReacceptanceModal />
            <ChatRealtimeMount />
            {/* `?ref=CODE` capture + post-login claim. Client host only: the referral
                programme is a CLIENT/MASTER surface and the staff sub-sites must never
                write an attribution capture. Headless — renders nothing. */}
            {isClientHost && <ReferralCaptureMount />}
            <Toaster richColors position="top-center" />
          </ThemeBoundary>
        </QueryClientProvider>
      </HostContextProvider>
    </TMAProvider>
  )
}
