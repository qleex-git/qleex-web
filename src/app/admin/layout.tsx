'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/stores/auth'
import { AdminSidebar } from '@/components/admin/AdminSidebar'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, accessToken } = useAuthStore()
  const router = useRouter()

  useEffect(() => {
    if (!accessToken) { router.replace('/auth'); return }
    if (user && user.role !== 'ADMIN') { router.replace('/'); return }
  }, [accessToken, user, router])

  if (!accessToken || (user && user.role !== 'ADMIN')) return null

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <AdminSidebar variant="admin" />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl px-6 py-6">{children}</div>
      </main>
    </div>
  )
}
