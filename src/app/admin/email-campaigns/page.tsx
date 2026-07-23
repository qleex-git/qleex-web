'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { emailCampaignsApi } from '@/lib/admin-email-campaigns-api'
import { handleStaffError } from '@/lib/admin-api'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/layout/PageHeader'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { DataSurface } from '@/components/shared/DataSurface'
import { EmptyState } from '@/components/shared/EmptyState'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { Plus, Mail } from 'lucide-react'
import { formatDateTimeInTz } from '@/lib/format'
import type { EmailCampaignDto, EmailCampaignStatus } from '@/types/admin-email-campaigns'
import { useAuthStore } from '@/stores/auth'
import { hasPermission } from '@/lib/permissions'
import { AccessDenied } from '@/components/admin/AccessDenied'

const STATUS_LABEL: Record<EmailCampaignStatus, string> = {
  DRAFT:     'Черновик',
  SCHEDULED: 'Запланирована',
  RUNNING:   'Отправляется',
  PAUSED:    'На паузе',
  COMPLETED: 'Завершена',
  CANCELLED: 'Отменена',
  FAILED:    'Ошибка',
}

const STATUS_BADGE: Record<EmailCampaignStatus, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  DRAFT:     'outline',
  SCHEDULED: 'secondary',
  RUNNING:   'default',
  PAUSED:    'secondary',
  COMPLETED: 'secondary',
  CANCELLED: 'destructive',
  FAILED:    'destructive',
}

const STATUS_FILTERS: Array<{ value: 'all' | EmailCampaignStatus; label: string }> = [
  { value: 'all',       label: 'Все' },
  { value: 'DRAFT',     label: 'Черновики' },
  { value: 'SCHEDULED', label: 'Запланированы' },
  { value: 'RUNNING',   label: 'Идут' },
  { value: 'PAUSED',    label: 'На паузе' },
  { value: 'COMPLETED', label: 'Завершены' },
  { value: 'CANCELLED', label: 'Отменены' },
  { value: 'FAILED',    label: 'Ошибки' },
]

export default function AdminEmailCampaignsPage() {
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const role = user?.role ?? ''
  const allowed = hasPermission(role, 'MANAGE_EMAIL_CAMPAIGNS')

  const [statusFilter, setStatusFilter] = useState<'all' | EmailCampaignStatus>('all')

  const query = useQuery({
    queryKey: ['admin', 'email-campaigns', statusFilter],
    queryFn: () => emailCampaignsApi.list(statusFilter === 'all' ? {} : { status: statusFilter }).then((r) => r.data.data ?? []),
    enabled: allowed,
  })

  if (!allowed) {
    return <AccessDenied />
  }

  // 404 from the backend means the master flag is OFF — surface that
  // explicitly instead of treating it as a generic error.
  const flagOff =
    query.isError &&
    (query.error as { response?: { status?: number } } | undefined)?.response?.status === 404

  if (flagOff) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Email-рассылки"
          description="Маркетинговые рассылки по подписавшимся пользователям."
        />
        <Card variant="flat" padding="lg">
          <div className="flex items-start gap-3">
            <Mail className="h-5 w-5 mt-0.5 text-text-muted" aria-hidden />
            <div>
              <h2 className="font-medium">Модуль выключен</h2>
              <p className="text-sm text-text-muted mt-1">
                Email-рассылки отключены через master-флаг (
                <code className="bg-surface-tinted px-1 py-0.5 rounded text-xs">EMAIL_CAMPAIGNS_ENABLED=false</code>
                ). Для включения попросите оператора пройти Phase D из{' '}
                <code className="bg-surface-tinted px-1 py-0.5 rounded text-xs">
                  docs/runbooks/email-campaigns-flag-on-checklist.md
                </code>
                .
              </p>
            </div>
          </div>
        </Card>
      </div>
    )
  }

  const filterBar = (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Фильтр по статусу">
      {STATUS_FILTERS.map((f) => (
        <Button
          key={f.value}
          variant={statusFilter === f.value ? 'default' : 'outline'}
          size="sm"
          onClick={() => setStatusFilter(f.value)}
          role="tab"
          aria-selected={statusFilter === f.value}
        >
          {f.label}
        </Button>
      ))}
    </div>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email-рассылки"
        description="Маркетинговые рассылки по подписавшимся пользователям. Согласие 38-ФЗ ст.18 проверяется на каждой отправке."
        actions={
          <Button onClick={() => router.push('/admin/email-campaigns/new')}>
            <Plus className="h-4 w-4 mr-2" />
            Новая рассылка
          </Button>
        }
      />

      {query.isError ? (
        <QueryErrorCard
          onRetry={() => {
            handleStaffError(query.error)
            return void query.refetch()
          }}
        />
      ) : (
        <DataSurface
          items={query.data ?? []}
          isLoading={query.isLoading}
          toolbar={filterBar}
          density="compact"
          ariaLabel="Email-рассылки"
          emptyState={<EmptyState size="inline" title="Нет рассылок в выбранном фильтре." />}
          renderCard={(c) => <CampaignCard key={c.id} campaign={c} onClick={() => router.push(`/admin/email-campaigns/${c.id}`)} />}
          renderTable={() => (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="px-4 py-2 text-left">Название</th>
                  <th className="px-4 py-2 text-left">Статус</th>
                  <th className="px-4 py-2 text-left">Аудитория</th>
                  <th className="px-4 py-2 text-left">Доставлено</th>
                  <th className="px-4 py-2 text-left">Bounce/Жалоб</th>
                  <th className="px-4 py-2 text-left">Создал</th>
                </tr>
              </thead>
              <tbody>
                {(query.data ?? []).map((c) => (
                  <tr
                    key={c.id}
                    className="border-b cursor-pointer hover:bg-surface-hover"
                    onClick={() => router.push(`/admin/email-campaigns/${c.id}`)}
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium">{c.title}</div>
                      <div className="text-xs text-text-muted truncate max-w-md">{c.subject}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={STATUS_BADGE[c.status]}>{STATUS_LABEL[c.status]}</Badge>
                      {c.approvedByUserId == null && c.status === 'DRAFT' && (
                        <Badge variant="outline" className="ml-2 text-state-warning border-state-warning">
                          Review
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">{c.audienceSize.toLocaleString('ru-RU')}</td>
                    <td className="px-4 py-3">{c.deliveredCount.toLocaleString('ru-RU')}</td>
                    <td className="px-4 py-3">
                      {(c.bounceCount > 0 || c.complaintCount > 0) ? (
                        <span className="text-state-error">
                          {c.bounceCount} / {c.complaintCount}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-text-muted">
                      {c.createdByEmail}<br />
                      {formatDateTimeInTz(c.createdAt, 'Europe/Moscow')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        />
      )}
    </div>
  )
}

function CampaignCard({ campaign: c, onClick }: { campaign: EmailCampaignDto; onClick: () => void }) {
  const metadata = [
    { label: `Аудитория: ${c.audienceSize.toLocaleString('ru-RU')}` },
    ...(c.deliveredCount > 0 ? [{ label: `Доставлено: ${c.deliveredCount.toLocaleString('ru-RU')}` }] : []),
    ...(c.bounceCount > 0 ? [{ label: `Bounce: ${c.bounceCount.toLocaleString('ru-RU')}` }] : []),
    ...(c.complaintCount > 0 ? [{ label: `Жалоб: ${c.complaintCount.toLocaleString('ru-RU')}` }] : []),
    { label: `Создал: ${c.createdByEmail}` },
    { label: formatDateTimeInTz(c.createdAt, 'Europe/Moscow') },
  ]

  return (
    <MobileDataCard
      title={c.title}
      subtitle={c.subject}
      status={{ label: STATUS_LABEL[c.status], variant: STATUS_BADGE[c.status] }}
      metadata={metadata}
      onClick={onClick}
    />
  )
}
