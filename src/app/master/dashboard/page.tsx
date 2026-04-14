'use client'

import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { mastersApi } from '@/lib/api'
import { useQuery } from '@tanstack/react-query'
import { DashboardIndividual } from '@/components/master/dashboard/DashboardIndividual'
import { DashboardSalon } from '@/components/master/dashboard/DashboardSalon'
import { DashboardSkeleton } from '@/components/master/dashboard/shared'

export default function MasterDashboardPage() {
  const auth = useRequireAuth()
  const { user } = useAuthStore()
  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then(r => r.data.data),
    staleTime: 30_000,
    retry: false,
  })

  if (!auth) return null

  if (user?.role !== 'MASTER' && user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN') {
    return (
      <div className="flex items-center justify-center py-20 text-[14px] text-foreground/50">
        Доступ только для мастеров
      </div>
    )
  }

  if (profileLoading) return <DashboardSkeleton />

  return profile?.profileType === 'SALON_OWNER'
    ? <DashboardSalon />
    : <DashboardIndividual />
}
