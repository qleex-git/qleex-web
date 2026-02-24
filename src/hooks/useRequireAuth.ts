'use client'

import { useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'

export function useRequireAuth() {
  const router = useRouter()
  const pathname = usePathname()
  const { accessToken } = useAuthStore()

  useEffect(() => {
    if (!accessToken) {
      router.replace(`/auth?from=${encodeURIComponent(pathname)}`)
    }
  }, [accessToken, pathname, router])

  return !!accessToken
}
