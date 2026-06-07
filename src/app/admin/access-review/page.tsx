'use client'

import { useQuery } from '@tanstack/react-query'
import { adminApi, handleStaffError, type StaffAccessReviewRow } from '@/lib/admin-api'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/PageHeader'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { useAuthStore } from '@/stores/auth'
import { isSuperAdmin } from '@/lib/staff'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

/** Phase 3b — staff access review (SUPER_ADMIN). Periodic re-certification: who has staff access,
 *  granted by whom, last login, and any role expiry. JSON table + CSV export (backend-gated). */
export default function AccessReviewPage() {
  const superAdmin = isSuperAdmin(useAuthStore((s) => s.user?.role ?? ''))

  const { data: rows, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'access-review'],
    queryFn: () => adminApi.accessReview().then((r) => r.data.data ?? []),
    enabled: superAdmin,
  })

  const exportCsv = async () => {
    try {
      const res = await adminApi.accessReviewCsv()
      // With responseType:'blob' the body is already a Blob. Guard against a
      // non-Blob body (e.g. an error JSON slipped past an interceptor) so we
      // don't silently download a .csv containing the raw error payload.
      if (!(res.data instanceof Blob)) {
        handleStaffError(new Error('Unexpected CSV response'))
        return
      }
      const blob = res.data
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `staff-access-review-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Экспорт готов')
    } catch (err) {
      handleStaffError(err)
    }
  }

  if (!superAdmin) {
    return <p className="text-text-muted">Доступно только SUPER_ADMIN.</p>
  }
  if (isError) return <QueryErrorCard onRetry={() => void refetch()} />

  return (
    <div className="space-y-5">
      <PageHeader
        title="Сверка доступа сотрудников"
        description="Кто имеет staff-доступ, кем выдан, последний вход и срок действия"
        actions={<Button variant="outline" size="sm" onClick={() => void exportCsv()}>Скачать CSV</Button>}
      />

      {isLoading ? (
        <div className="text-[14px] text-text-muted">Загрузка…</div>
      ) : (rows?.length ?? 0) === 0 ? (
        <div className="text-[14px] text-text-muted">Нет сотрудников.</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border-rest">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-surface-tinted text-text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Email</th>
                <th className="px-3 py-2 font-medium">Роль</th>
                <th className="px-3 py-2 font-medium">Статус</th>
                <th className="px-3 py-2 font-medium">Выдал</th>
                <th className="px-3 py-2 font-medium">Последний вход</th>
                <th className="px-3 py-2 font-medium">Истекает</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-rest">
              {rows!.map((r: StaffAccessReviewRow) => (
                <tr key={r.id}>
                  <td className="px-3 py-2">{r.email ?? r.id.slice(0, 8) + '…'}</td>
                  <td className="px-3 py-2 font-medium">{r.role}</td>
                  <td className={cn('px-3 py-2', r.status !== 'ACTIVE' && 'text-state-error')}>{r.status}</td>
                  <td className="px-3 py-2 text-text-muted">{r.grantedByEmail ?? '—'}</td>
                  <td className="px-3 py-2 text-text-muted">{fmt(r.lastLoginAt)}</td>
                  <td className={cn('px-3 py-2', r.roleExpiresAt ? 'text-amber-700' : 'text-text-muted')}>
                    {r.roleExpiresAt ? fmt(r.roleExpiresAt) : 'бессрочно'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function fmt(iso: string | null): string {
  if (!iso) return '—'
  try { return new Date(iso).toLocaleString('ru-RU') } catch { return iso }
}
