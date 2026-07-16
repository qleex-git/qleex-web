'use client'

import { useEffect, useRef } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'
import { useAuthSheetStore } from '@/stores/auth-sheet'
import { useHostContext } from './useHostContext'
import { useTMA } from './useTelegramApp'
import { ensureTelegramLoggedIn } from './useTMAAutoLogin'

export function useRequireAuth() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const search = searchParams.toString()
  // Field selectors (not the whole-store subscription) so this guard-bearing
  // hook doesn't re-render on unrelated auth-store mutations (refreshing /
  // bootstrapPending toggles during the bootstrap sequence).
  const accessToken = useAuthStore((s) => s.accessToken)
  const hydrated = useAuthStore((s) => s.hydrated)
  const sessionStatus = useAuthStore((s) => s.sessionStatus)
  const ctx = useHostContext()
  const { isTMA, rawInitData } = useTMA()
  const attemptedRef = useRef(false)

  // Non-client subdomains redirect to /auth instead of showing AuthSheet
  const useFullPageAuth = ctx === 'master' || ctx === 'admin' || ctx === 'support'

  useEffect(() => {
    if (!hydrated) return
    if (accessToken) return
    // Reload race: the on-load silent refresh (RT cookie → AT) is async. While the
    // session is `bootstrapping` (persisted user, AT not yet restored) OR `degraded`
    // (a transient refresh failure that the recovery loop is still retrying), wait —
    // don't bounce to login. Providers is the terminal authority: on success the AT
    // is set (caught above); on a DEFINITIVE failure it calls logout() →
    // sessionStatus 'anonymous' and this effect re-runs to fall through to the
    // prompt below. A transient outage keeps the user optimistically signed in.
    if (sessionStatus === 'bootstrapping' || sessionStatus === 'degraded') return
    if (isTMA === null) return

    if (isTMA && rawInitData && !attemptedRef.current) {
      attemptedRef.current = true
      ensureTelegramLoggedIn(rawInitData).then((ok) => {
        if (!ok) {
          if (useFullPageAuth) {
            const returnTo = search ? `${pathname}?${search}` : pathname
            router.replace(`/auth?returnTo=${encodeURIComponent(returnTo)}`)
          } else {
            useAuthSheetStore.getState().openAuth()
          }
        }
      })
      return
    }

    if (!isTMA) {
      if (useFullPageAuth) {
        const returnTo = search ? `${pathname}?${search}` : pathname
        router.replace(`/auth?returnTo=${encodeURIComponent(returnTo)}`)
      } else {
        useAuthSheetStore.getState().openAuth()
      }
    }
  }, [hydrated, accessToken, sessionStatus, isTMA, rawInitData, pathname, search, router, useFullPageAuth])

  return hydrated && !!accessToken
}
