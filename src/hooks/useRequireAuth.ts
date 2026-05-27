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
  const { accessToken, hydrated, refreshing, user } = useAuthStore()
  const ctx = useHostContext()
  const { isTMA, rawInitData } = useTMA()
  const attemptedRef = useRef(false)

  // Non-client subdomains redirect to /auth instead of showing AuthSheet
  const useFullPageAuth = ctx === 'master' || ctx === 'admin' || ctx === 'support'

  useEffect(() => {
    if (!hydrated) return
    if (accessToken) return
    // Reload race: the on-load silent refresh (RT cookie → AT) is async. Don't
    // prompt for login while it's in flight, or while a persisted user exists
    // but its AT hasn't been restored yet — wait for the refresh to resolve.
    // On refresh failure Providers calls logout() (clears `user`, `refreshing`)
    // and this effect re-runs to correctly fall through to the prompt below.
    if (refreshing) return
    if (user) return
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
  }, [hydrated, accessToken, refreshing, user, isTMA, rawInitData, pathname, search, router, useFullPageAuth])

  return hydrated && !!accessToken
}
