'use client'

import { useEffect } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'
import { buildFullPath, buildLocalAuthUrl } from '@/lib/urls'
import { MasterSidebar } from '@/components/master/MasterSidebar'
import { MasterBottomNav } from '@/components/master/MasterBottomNav'
import { useTMA } from '@/hooks/useTelegramApp'

export default function MasterLayout({ children }: { children: React.ReactNode }) {
  const { user, accessToken, hydrated } = useAuthStore()
  const { isTMA } = useTMA()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const search = searchParams.toString()

  useEffect(() => {
    if (!hydrated) return
    if (!accessToken) { router.replace(buildLocalAuthUrl(buildFullPath(pathname, search))); return }
    if (user && user.role !== 'MASTER' && user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
      router.replace('/')
    }
  }, [hydrated, accessToken, user, router, pathname, search])

  if (!hydrated || !accessToken || (user && user.role !== 'MASTER' && user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN')) return null

  return (
    <div className="flex min-h-[100dvh] overflow-hidden bg-background">
      {!isTMA && <MasterSidebar />}
      <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto outline-none">
        <div className="mx-auto max-w-3xl px-4 py-4 pb-[calc(var(--bottom-nav-h)+var(--sai-bottom)+1rem)] md:px-6 md:py-6 md:pb-6">
          {children}
        </div>
      </main>
      {!isTMA && <MasterBottomNav />}
    </div>
  )
}
