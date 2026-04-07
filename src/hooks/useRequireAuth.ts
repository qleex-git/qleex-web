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
  const { accessToken, hydrated } = useAuthStore()
  const ctx = useHostContext()
  const { isTMA, rawInitData } = useTMA()
  const attemptedRef = useRef(false)

  // Non-client subdomains redirect to /auth instead of showing AuthSheet
  const useFullPageAuth = ctx === 'master' || ctx === 'admin' || ctx === 'support'

  useEffect(() => {
    if (!hydrated) return
    if (accessToken) return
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
  }, [hydrated, accessToken, isTMA, rawInitData, pathname, search, router, useFullPageAuth])

  return hydrated && !!accessToken
}
