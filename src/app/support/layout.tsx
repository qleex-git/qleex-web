'use client'

import { useEffect } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'
import { buildFullPath, buildLocalAuthUrl } from '@/lib/urls'
import { AdminSidebar } from '@/components/admin/AdminSidebar'
import { AdminBottomNav } from '@/components/admin/AdminBottomNav'
import { canAccessSupport } from '@/lib/permissions'
import { AccessDenied } from '@/components/admin/AccessDenied'

export default function SupportLayout({ children }: { children: React.ReactNode }) {
  const { user, accessToken, hydrated } = useAuthStore()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const search = searchParams.toString()

  useEffect(() => {
    if (!hydrated) return
    if (!accessToken) { router.replace(buildLocalAuthUrl(pathname)); return }
    if (user && !canAccessSupport(user.role)) { router.replace('/'); return }
  }, [hydrated, accessToken, user, router, pathname, search])

  if (!hydrated || !accessToken) return null
  if (user && !canAccessSupport(user.role)) return <AccessDenied />

  return (
    <div className="flex min-h-[100dvh] overflow-hidden bg-surface-base">
      <AdminSidebar variant="support" />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-5 py-6 pb-[calc(var(--bottom-nav-h)+var(--sai-bottom)+1rem)] sm:px-8 md:py-8 md:pb-8">
          {children}
        </div>
      </main>
      <AdminBottomNav variant="support" />
    </div>
  )
}
