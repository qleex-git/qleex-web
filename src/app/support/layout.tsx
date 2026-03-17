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
  const { user, accessToken } = useAuthStore()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const search = searchParams.toString()

  useEffect(() => {
    if (!accessToken) { router.replace(buildLocalAuthUrl(buildFullPath(pathname, search))); return }
    if (user && !canAccessSupport(user.role)) { router.replace('/'); return }
  }, [accessToken, user, router, pathname, search])

  if (!accessToken) return null
  if (user && !canAccessSupport(user.role)) return <AccessDenied />

  return (
    <div className="flex min-h-[100dvh] overflow-hidden bg-background">
      <AdminSidebar variant="support" />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl px-4 py-4 pb-[calc(var(--bottom-nav-h)+var(--sai-bottom)+1rem)] md:px-6 md:py-6 md:pb-6">
          {children}
        </div>
      </main>
      <AdminBottomNav variant="support" />
    </div>
  )
}
