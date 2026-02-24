'use client'

import { useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'
import { MasterSidebar } from '@/components/master/MasterSidebar'

export default function MasterLayout({ children }: { children: React.ReactNode }) {
  const { user, accessToken } = useAuthStore()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (!accessToken) { router.replace(`/auth?from=${encodeURIComponent(pathname)}`); return }
    if (user && user.role !== 'MASTER' && user.role !== 'ADMIN') {
      router.replace('/')
    }
  }, [accessToken, user, router, pathname])

  if (!accessToken || (user && user.role !== 'MASTER' && user.role !== 'ADMIN')) return null

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <MasterSidebar />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-6 py-6">{children}</div>
      </main>
    </div>
  )
}
