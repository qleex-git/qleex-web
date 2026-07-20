'use client'

import { KPICard } from '@/components/admin/analytics/KPICard'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { AnalyticsCard } from '@/components/shared/AnalyticsCard'
import { useTrustSafety } from '@/hooks/admin/useAnalytics'
import { EmptyState } from '@/components/shared/EmptyState'

export default function TrustSafetyPage() {
  const { data, isLoading, isError, refetch } = useTrustSafety()

  if (isLoading) return <div className="h-96 rounded-2xl motion-shimmer" />
  if (isError && !data) return <QueryErrorCard onRetry={() => void refetch()} />
  if (!data) return <EmptyState size="inline" title="Нет данных" />

  return (
    <div className="space-y-6">
      <AnalyticsCard title="Устройства">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <KPICard title="Доверенных" value={data.trustedDevices} />
          <KPICard title="Отозвано" value={data.revokedDevices} />
          <KPICard title="Высокий риск" value={data.highRiskDevices} />
        </div>
      </AnalyticsCard>

      <AnalyticsCard title="Аккаунты и доступ">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <KPICard title="OTP brute-force" value={data.otpBruteForceSignals} />
          <KPICard title="Ждут удаления" value={data.pendingDeletion} />
          <KPICard title="Удалено (30д)" value={data.deletedLast30d} />
          <KPICard title="Отзыв согласий" value={data.legalWithdrawals} />
        </div>
      </AnalyticsCard>
    </div>
  )
}
