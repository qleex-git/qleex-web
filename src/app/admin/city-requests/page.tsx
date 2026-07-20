'use client'

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { adminApi } from '@/lib/admin-api'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { DataSurface } from '@/components/shared/DataSurface'
import { EmptyState } from '@/components/shared/EmptyState'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import type { AdminMasterModerationDto } from '@/types/admin'
import { MapPin, ExternalLink, CalendarDays } from 'lucide-react'

const DESCRIPTION =
  'Мастера из городов, которых пока нет на Qleex («моего города нет в списке»). Их профили скрыты из каталога — список показывает спрос, какой город открыть следующим.'

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })
  } catch {
    return '—'
  }
}

export default function AdminCityRequestsPage() {
  const router = useRouter()

  const { data: rows, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'city-requests'],
    queryFn: () => adminApi.listCityRequests().then((r) => r.data.data ?? []),
  })

  // Demand per city — group the (newest-first) rows and rank by count for the summary chips.
  const byCity = useMemo(() => {
    const map = new Map<string, number>()
    for (const r of rows ?? []) {
      const key = r.city?.trim() || '— без города —'
      map.set(key, (map.get(key) ?? 0) + 1)
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1])
  }, [rows])

  if (isError) {
    return (
      <div className="space-y-4">
        <PageHeader title="Заявки городов" description={DESCRIPTION} />
        <QueryErrorCard onRetry={() => refetch()} />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Заявки городов" description={DESCRIPTION} />

      {byCity.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {byCity.map(([city, count]) => (
            <span
              key={city}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border-rest bg-surface-base px-3 py-1.5 text-sm"
            >
              <MapPin size={14} className="text-primary" />
              <span className="font-medium">{city}</span>
              <span className="rounded-full bg-primary/10 px-1.5 text-xs font-semibold text-primary">{count}</span>
            </span>
          ))}
        </div>
      )}

      <DataSurface
        items={rows ?? []}
        isLoading={isLoading}
        density="compact"
        ariaLabel="Заявки на города вне платформы"
        emptyState={<EmptyState size="inline" title="Пока нет заявок из городов вне платформы" />}
        renderCard={(m: AdminMasterModerationDto) => (
          <MobileDataCard
            key={m.id}
            title={m.displayName}
            subtitle={m.city || '— без города —'}
            metadata={[{ icon: CalendarDays, label: formatDate(m.createdAt) }]}
            actions={[
              {
                label: 'Профиль',
                icon: ExternalLink,
                variant: 'outline' as const,
                onClick: () => router.push(`/users/${m.userId}`),
              },
            ]}
          />
        )}
        renderTable={() => (
          <div className="rounded-2xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-surface-tinted">
                <tr>
                  {['Мастер', 'Город', 'Зарегистрирован', ''].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-xs text-text-muted">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {(rows ?? []).map((m) => (
                  <tr key={m.id} className="hover:bg-surface-tinted/50 transition-colors">
                    <td className="px-3 py-2 font-medium text-sm">{m.displayName}</td>
                    <td className="px-3 py-2 text-sm">{m.city || '—'}</td>
                    <td className="px-3 py-2 text-text-muted text-sm">{formatDate(m.createdAt)}</td>
                    <td className="px-3 py-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-lg h-8 text-xs"
                        onClick={() => router.push(`/users/${m.userId}`)}
                      >
                        <ExternalLink size={13} className="mr-1" /> Профиль
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      />
    </div>
  )
}
