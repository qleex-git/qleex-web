'use client'

import { useEffect, useRef } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'
import { buildFullPath, buildLocalAuthUrl } from '@/lib/urls'
import { useTMA } from './useTelegramApp'
import { ensureTelegramLoggedIn } from './useTMAAutoLogin'

export function useRequireAuth() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const search = searchParams.toString()
  const { accessToken, hydrated } = useAuthStore()
  const { isTMA, rawInitData } = useTMA()
  const attemptedRef = useRef(false)

  useEffect(() => {
    if (!hydrated) return
    if (accessToken) return
    if (isTMA === null) return // still detecting

    if (isTMA && rawInitData && !attemptedRef.current) {
      attemptedRef.current = true
      ensureTelegramLoggedIn(rawInitData).then((ok) => {
        if (!ok) {
          router.replace(buildLocalAuthUrl(buildFullPath(pathname, search)))
        }
      })
      return
    }

    if (!isTMA) {
      router.replace(buildLocalAuthUrl(buildFullPath(pathname, search)))
    }
  }, [hydrated, accessToken, isTMA, rawInitData, pathname, search, router])

  return hydrated && !!accessToken
}
