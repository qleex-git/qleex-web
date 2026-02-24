'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'

export function useRequireAuth(redirectTo = '/auth') {
  const router = useRouter()
  const { accessToken } = useAuthStore()

  useEffect(() => {
    if (!accessToken) {
      router.replace(redirectTo)
    }
  }, [accessToken, redirectTo, router])

  return !!accessToken
}
