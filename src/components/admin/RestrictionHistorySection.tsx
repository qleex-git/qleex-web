'use client'

import { useQuery } from '@tanstack/react-query'
import { adminApi } from '@/lib/admin-api'
import { Card } from '@/components/ui/card'

const TYPE_LABEL: Record<string, string> = { BAN: 'Бан', SUSPEND: 'Блокировка' }

function formatDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Ban/suspend history for a user (the audit layer behind users.status). VIEW_USERS-gated, audited. */
export function RestrictionHistorySection({ userId }: { userId: string }) {
  const { data } = useQuery({
    queryKey: ['admin', 'user-restrictions', userId],
    queryFn: () => adminApi.userRestrictions(userId).then((r) => r.data.data ?? []),
    enabled: !!userId,
  })

  if (!data || data.length === 0) return null

  return (
    <Card variant="flat" padding="sm" className="space-y-2">
      <h2 className="text-sm font-semibold">История ограничений</h2>
      <ul className="space-y-2 text-sm">
        {data.map((r) => (
          <li key={r.id} className="border-b last:border-0 pb-2 last:pb-0">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-state-error/10 px-1.5 py-0.5 text-xs font-medium text-state-error">{TYPE_LABEL[r.type] ?? r.type}</span>
              <span className="text-text-muted text-xs">{formatDate(r.createdAt)}</span>
              {r.liftedAt && <span className="text-state-success text-xs">снято {formatDate(r.liftedAt)}</span>}
            </div>
            <p className="mt-1 whitespace-pre-wrap text-text-muted">{r.reason}</p>
          </li>
        ))}
      </ul>
    </Card>
  )
}
