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
  const { data: profile, isFetched } = useQuery({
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

  // Gate on `isFetched` (monotonic — true once the query settles, success OR
  // error) NOT `isLoading`. A no-profile master gets a 404 here, and `isLoading`
  // toggles back to true on every refetch (DashboardIndividual shares this exact
  // query and its mount re-triggers a fetch) → the skeleton unmounts the
  // dashboard → remount → refetch → an infinite remount/refetch storm that
  // hammered /app/masters/me* until the rate-limiter 429'd. `isFetched` stays
  // true after the first settle, so the dashboard mounts once and stays mounted.
  if (!isFetched) return <DashboardSkeleton />

  return profile?.profileType === 'SALON_OWNER'
    ? <DashboardSalon />
    : <DashboardIndividual />
}
