'use client'

import { useEffect } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'
import { buildFullPath, buildLocalAuthUrl } from '@/lib/urls'

export function useRequireAuth() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const search = searchParams.toString()
  const { accessToken, hydrated } = useAuthStore()

  useEffect(() => {
    if (hydrated && !accessToken) {
      router.replace(buildLocalAuthUrl(buildFullPath(pathname, search)))
    }
  }, [hydrated, accessToken, pathname, search, router])

  return hydrated && !!accessToken
}
