'use client'

import { useEffect } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'
import { buildFullPath, buildLocalAuthUrl } from '@/lib/urls'
import { MasterSidebar } from '@/components/master/MasterSidebar'
import { MasterBottomNav } from '@/components/master/MasterBottomNav'
import { EmailVerificationBanner } from '@/components/master/EmailVerificationBanner'
import { useTMA } from '@/hooks/useTelegramApp'

export default function MasterLayout({ children }: { children: React.ReactNode }) {
  const { user, accessToken, hydrated } = useAuthStore()
  const { isTMA } = useTMA()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const search = searchParams.toString()

  // Public master pages — skip auth, render without chrome
  const isPublicPage = pathname === '/master/help'

  useEffect(() => {
    if (isPublicPage || !hydrated) return
    if (!accessToken) { router.replace(buildLocalAuthUrl(pathname)); return }
    if (user && user.role !== 'MASTER' && user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
      router.replace('/')
    }
  }, [hydrated, accessToken, user, router, pathname, search, isPublicPage])

  if (isPublicPage) return <>{children}</>

  if (!hydrated || !accessToken || (user && user.role !== 'MASTER' && user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN')) return null

  return (
    <div className="flex min-h-[100dvh] overflow-hidden bg-surface-base">
      {!isTMA && <MasterSidebar />}
      <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto outline-none">
        <div className="mx-auto max-w-6xl px-5 py-6 pb-[calc(var(--bottom-nav-h)+var(--sai-bottom)+1rem)] sm:px-8 md:py-8 md:pb-8">
          <EmailVerificationBanner />
          {children}
        </div>
      </main>
      {!isTMA && <MasterBottomNav />}
    </div>
  )
}
