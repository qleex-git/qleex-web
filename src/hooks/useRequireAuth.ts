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
  const { accessToken } = useAuthStore()

  useEffect(() => {
    if (!accessToken) {
      router.replace(buildLocalAuthUrl(buildFullPath(pathname, search)))
    }
  }, [accessToken, pathname, search, router])

  return !!accessToken
}
