'use client'

import { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { emailCampaignsApi } from '@/lib/admin-email-campaigns-api'
import { handleStaffError } from '@/lib/admin-api'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { PageHeader } from '@/components/layout/PageHeader'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { CopyIdButton } from '@/components/admin/CopyIdButton'
import {
  CheckCircle2,
  XCircle,
  Eye,
  Play,
  Pause,
  Square,
  AlertCircle,
  Trash2,
} from 'lucide-react'
import { formatDateTimeInTz } from '@/lib/format'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth'
import { hasPermission } from '@/lib/permissions'
import { AccessDenied } from '@/components/admin/AccessDenied'
import type { AudiencePreviewDto, EmailCampaignStatus } from '@/types/admin-email-campaigns'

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

type DialogKind = 'approve' | 'reject' | 'schedule' | 'cancel' | 'pause' | 'resume' | 'delete'

export default function EmailCampaignDetailPage() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const id = params.id
  const user = useAuthStore((s) => s.user)
  const role = user?.role ?? ''
  const allowed = hasPermission(role, 'MANAGE_EMAIL_CAMPAIGNS')
  const qc = useQueryClient()

  const [dialog, setDialog] = useState<DialogKind | null>(null)
  const [scheduledAtInput, setScheduledAtInput] = useState('')
  const [preview, setPreview] = useState<AudiencePreviewDto | null>(null)

  const query = useQuery({
    queryKey: ['admin', 'email-campaigns', id],
    queryFn: () => emailCampaignsApi.get(id).then((r) => r.data.data!),
    enabled: allowed && !!id,
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'email-campaigns'] })
  }

  const approve = useMutation({
    mutationFn: (reason: string) => emailCampaignsApi.approve(id, reason),
    onSuccess: () => { toast.success('Кампания одобрена'); setDialog(null); invalidate() },
    onError: (err) => {
      const status = (err as { response?: { status?: number } }).response?.status
      const code = (err as { response?: { data?: { errorCode?: string } } }).response?.data?.errorCode
      if (status === 409 && code === 'EMAIL_CAMPAIGN_SELF_APPROVAL_FORBIDDEN') {
        toast.error('Самоодобрение запрещено: одобрить может только другой администратор.')
      } else {
        handleStaffError(err)
      }
      setDialog(null)
    },
  })

  const reject = useMutation({
    mutationFn: (reason: string) => emailCampaignsApi.reject(id, reason),
    onSuccess: () => { toast.success('Одобрение сброшено, причины записаны'); setDialog(null); invalidate() },
    onError: (err) => { handleStaffError(err); setDialog(null) },
  })

  const schedule = useMutation({
    mutationFn: ({ scheduledAt, reason }: { scheduledAt: string; reason: string }) =>
      emailCampaignsApi.schedule(id, scheduledAt, reason),
    onSuccess: () => { toast.success('Кампания запланирована'); setDialog(null); setScheduledAtInput(''); invalidate() },
    onError: (err) => {
      const status = (err as { response?: { status?: number } }).response?.status
      const code = (err as { response?: { data?: { errorCode?: string } } }).response?.data?.errorCode
      if (status === 409 && code === 'EMAIL_CAMPAIGN_NOT_APPROVED') {
        toast.error('Кампания не одобрена. Сначала вызовите /approve.')
      } else {
        handleStaffError(err)
      }
      setDialog(null)
    },
  })

  const cancel = useMutation({
    mutationFn: (reason: string) => emailCampaignsApi.cancel(id, reason),
    onSuccess: () => { toast.success('Кампания отменена'); setDialog(null); invalidate() },
    onError: (err) => { handleStaffError(err); setDialog(null) },
  })

  const pause = useMutation({
    mutationFn: (reason: string) => emailCampaignsApi.pause(id, reason),
    onSuccess: () => { toast.success('Кампания на паузе'); setDialog(null); invalidate() },
    onError: (err) => { handleStaffError(err); setDialog(null) },
  })

  const resume = useMutation({
    mutationFn: (reason: string) => emailCampaignsApi.resume(id, reason),
    onSuccess: () => { toast.success('Кампания возобновлена'); setDialog(null); invalidate() },
    onError: (err) => { handleStaffError(err); setDialog(null) },
  })

  const deleteDraft = useMutation({
    mutationFn: (reason: string) => emailCampaignsApi.delete(id, reason),
    onSuccess: () => { toast.success('Черновик удалён'); setDialog(null); router.push('/admin/email-campaigns') },
    onError: (err) => { handleStaffError(err); setDialog(null) },
  })

  const previewMut = useMutation({
    mutationFn: () => emailCampaignsApi.preview(id),
    onSuccess: (r) => setPreview(r.data.data!),
    onError: handleStaffError,
  })

  if (!allowed) {
    return <AccessDenied />
  }

  if (query.isLoading) {
    return <p className="text-sm text-text-muted">Загрузка...</p>
  }

  if (query.isError) {
    return <QueryErrorCard onRetry={() => void query.refetch()} />
  }

  const c = query.data
  if (!c) return null

  const isApproved = c.approvedByUserId != null
  const isTerminal = c.status === 'COMPLETED' || c.status === 'CANCELLED' || c.status === 'FAILED'

  const canApprove = c.status === 'DRAFT' && !isApproved
  const canReject  = c.status === 'DRAFT'
  const canSchedule = c.status === 'DRAFT' && isApproved
  const canPause = c.status === 'SCHEDULED' || c.status === 'RUNNING'
  const canResume = c.status === 'PAUSED'
  const canCancel = !isTerminal && c.status !== 'DRAFT'
  const canDelete = c.status === 'DRAFT'

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title={c.title}
        description={c.subject}
        backHref="/admin/email-campaigns"
        actions={<CopyIdButton id={c.id} />}
      />

      {/* Status + approval surface */}
      <div className="rounded-2xl border bg-white p-4 space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant={STATUS_BADGE[c.status]}>{STATUS_LABEL[c.status]}</Badge>
          {!isApproved && c.status === 'DRAFT' && (
            <Badge variant="outline" className="text-state-warning border-state-warning">
              Нужен review
            </Badge>
          )}
          {isApproved && (
            <Badge variant="secondary">Одобрено</Badge>
          )}
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
          <Field label="Создатель" value={c.createdByEmail} />
          <Field label="Создано" value={formatDateTimeInTz(c.createdAt, 'Europe/Moscow')} />
          {c.approvedByUserId && (
            <Field label="Одобрил (user id)" value={c.approvedByUserId} mono />
          )}
          {c.approvedAt && (
            <Field label="Одобрено" value={formatDateTimeInTz(c.approvedAt, 'Europe/Moscow')} />
          )}
          {c.scheduledAt && (
            <Field label="Запланирована на" value={formatDateTimeInTz(c.scheduledAt, 'Europe/Moscow')} />
          )}
          {c.startedAt && (
            <Field label="Начало отправки" value={formatDateTimeInTz(c.startedAt, 'Europe/Moscow')} />
          )}
          {c.completedAt && (
            <Field label="Завершено" value={formatDateTimeInTz(c.completedAt, 'Europe/Moscow')} />
          )}
        </dl>

        {c.reviewNotes && (
          <div className="border-l-4 border-state-warning bg-state-warning/5 px-3 py-2 rounded-r">
            <p className="text-xs font-medium uppercase text-state-warning mb-1">Заметки review</p>
            <p className="text-sm whitespace-pre-wrap">{c.reviewNotes}</p>
          </div>
        )}
      </div>

      {/* Action bar */}
      <div className="rounded-2xl border bg-white p-4">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => previewMut.mutate()}
            disabled={previewMut.isPending}
          >
            <Eye className="h-4 w-4 mr-2" /> Preview
          </Button>
          {canApprove && (
            <Button variant="default" size="sm" onClick={() => setDialog('approve')}>
              <CheckCircle2 className="h-4 w-4 mr-2" /> Одобрить
            </Button>
          )}
          {canReject && (
            <Button variant="outline" size="sm" onClick={() => setDialog('reject')}>
              <XCircle className="h-4 w-4 mr-2" /> Отклонить
            </Button>
          )}
          {canSchedule && (
            <Button variant="default" size="sm" onClick={() => setDialog('schedule')}>
              <Play className="h-4 w-4 mr-2" /> Запланировать
            </Button>
          )}
          {canPause && (
            <Button variant="outline" size="sm" onClick={() => setDialog('pause')}>
              <Pause className="h-4 w-4 mr-2" /> Пауза
            </Button>
          )}
          {canResume && (
            <Button variant="default" size="sm" onClick={() => setDialog('resume')}>
              <Play className="h-4 w-4 mr-2" /> Возобновить
            </Button>
          )}
          {canCancel && (
            <Button variant="destructive" size="sm" onClick={() => setDialog('cancel')}>
              <Square className="h-4 w-4 mr-2" /> Отменить
            </Button>
          )}
          {canDelete && (
            <Button variant="destructive" size="sm" onClick={() => setDialog('delete')}>
              <Trash2 className="h-4 w-4 mr-2" /> Удалить
            </Button>
          )}
        </div>

        {c.status === 'DRAFT' && !isApproved && (
          <p className="text-xs text-text-muted mt-3 flex items-start gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden />
            Одобрить может только другой администратор (правило двух операторов).
            Сервер вернёт 409 на попытку самоодобрения.
          </p>
        )}
      </div>

      {/* Audience preview */}
      {preview && (
        <div className="rounded-2xl border bg-white p-4">
          <h2 className="font-medium mb-2">Аудитория</h2>
          <p className="text-sm">
            Размер:{' '}
            <strong className={preview.capWarning ? 'text-state-error' : ''}>
              {preview.audienceSize.toLocaleString('ru-RU')}
            </strong>{' '}
            / cap {preview.cap.toLocaleString('ru-RU')}
            {preview.capWarning && ' — превышен!'}
          </p>
          <p className="text-sm text-text-muted mt-2 mb-1">Выборка адресов (маскированные):</p>
          <ul className="text-sm font-mono space-y-0.5">
            {/* F17 — key={e} not {i}: emails inside the preview sample are
                masked but each entry is a distinct user; re-using the
                index as key breaks reconciliation when the operator
                re-runs preview with different filters. */}
            {preview.sampleMaskedEmails.map((e) => <li key={e}>{e}</li>)}
          </ul>
        </div>
      )}

      {/* Stats */}
      <div className="rounded-2xl border bg-white p-4">
        <h2 className="font-medium mb-3">Статистика</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <Stat label="Аудитория" value={c.audienceSize} />
          <Stat label="Доставлено" value={c.deliveredCount} />
          <Stat label="Bounce" value={c.bounceCount} alert={c.bounceCount > 0} />
          <Stat label="Жалоб" value={c.complaintCount} alert={c.complaintCount > 0} />
        </div>
      </div>

      {/* Audience filter (raw JSON) */}
      <div className="rounded-2xl border bg-white p-4">
        <h2 className="font-medium mb-2">Фильтр аудитории</h2>
        <pre className="text-xs bg-surface-tinted p-3 rounded overflow-x-auto">{c.audienceFilter}</pre>
      </div>

      {/* Body HTML preview — defense in depth.
          Backend already strips scripts / on* / javascript: / data: URIs via jsoup
          Safelist on every write. The iframe with sandbox="" adds a browser-level
          isolation layer: even if a future backend regression leaks an executable
          payload, `sandbox=""` (empty allow-list) blocks JS, forms, top-level
          navigation, and same-origin access. Bonus: closer to how the recipient
          mail client will render the body. */}
      <div className="rounded-2xl border bg-white p-4">
        <h2 className="font-medium mb-2">Тело письма (после sanitize)</h2>
        <iframe
          title="Превью тела письма"
          sandbox=""
          srcDoc={c.bodyHtml}
          className="w-full min-h-[360px] border rounded bg-white"
        />
      </div>

      {/* Dialogs */}
      <ReasonDialog
        open={dialog === 'approve'}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Одобрить кампанию"
        description="Подтвердите, что прошли 10-pt чек-лист (audience, phishing-links, image-host, mandatory headers, claims, third-parties, ToS, bot-spam, subject, cross-locale)."
        actionLabel="Одобрить"
        isPending={approve.isPending}
        onConfirm={(reason) => approve.mutate(reason)}
      />
      <ReasonDialog
        open={dialog === 'reject'}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Отклонить кампанию"
        description="Кампания вернётся в DRAFT. Опишите, какие пункты чек-листа не пройдены — автор увидит в reviewNotes."
        actionLabel="Отклонить"
        actionVariant="destructive"
        isPending={reject.isPending}
        onConfirm={(reason) => reject.mutate(reason)}
      />
      <ScheduleDialog
        open={dialog === 'schedule'}
        scheduledAt={scheduledAtInput}
        setScheduledAt={setScheduledAtInput}
        onOpenChange={(o) => !o && setDialog(null)}
        isPending={schedule.isPending}
        onConfirm={(reason) => schedule.mutate({ scheduledAt: scheduledAtInput, reason })}
      />
      <ReasonDialog
        open={dialog === 'pause'}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Поставить на паузу"
        description="Воркер остановит отправку после текущего пакета (~1 секунда). В отправке письма не пропадают."
        actionLabel="Пауза"
        isPending={pause.isPending}
        onConfirm={(reason) => pause.mutate(reason)}
      />
      <ReasonDialog
        open={dialog === 'resume'}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Возобновить кампанию"
        description="Кампания вернётся к статусу SCHEDULED — воркер заберёт её на следующем тике."
        actionLabel="Возобновить"
        isPending={resume.isPending}
        onConfirm={(reason) => resume.mutate(reason)}
      />
      <ReasonDialog
        open={dialog === 'cancel'}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Отменить кампанию"
        description="Кампания перейдёт в CANCELLED. Это терминальное состояние — возобновить нельзя, только создать новую."
        actionLabel="Отменить"
        actionVariant="destructive"
        isPending={cancel.isPending}
        onConfirm={(reason) => cancel.mutate(reason)}
      />
      <ReasonDialog
        open={dialog === 'delete'}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Удалить черновик"
        description="Удалить можно только DRAFT. Действие необратимо."
        actionLabel="Удалить"
        actionVariant="destructive"
        isPending={deleteDraft.isPending}
        onConfirm={(reason) => deleteDraft.mutate(reason)}
      />
    </div>
  )
}

function Field({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs uppercase text-text-muted">{label}</dt>
      <dd className={mono ? 'font-mono text-sm' : 'text-sm'}>{value}</dd>
    </div>
  )
}

function Stat({ label, value, alert = false }: { label: string; value: number; alert?: boolean }) {
  return (
    <div>
      <dt className="text-xs uppercase text-text-muted">{label}</dt>
      <dd className={`text-lg font-medium ${alert ? 'text-state-error' : ''}`}>
        {value.toLocaleString('ru-RU')}
      </dd>
    </div>
  )
}

function ScheduleDialog({
  open,
  scheduledAt,
  setScheduledAt,
  onOpenChange,
  isPending,
  onConfirm,
}: {
  open: boolean
  scheduledAt: string
  setScheduledAt: (v: string) => void
  onOpenChange: (open: boolean) => void
  isPending: boolean
  onConfirm: (reason: string) => void
}) {
  const [reason, setReason] = useState('')
  const trimmed = reason.trim()
  const canSubmit = !!scheduledAt && trimmed.length >= 5 && !isPending

  function handleOpenChange(value: boolean) {
    if (!value) setReason('')
    onOpenChange(value)
  }

  function handleConfirm() {
    if (!canSubmit) return
    onConfirm(trimmed)
    setReason('')
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Запланировать отправку</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              <p>
                Выберите время старта (по Europe/Moscow). Воркер заберёт
                кампанию на ближайшем тике scheduler-а (≤30s).
              </p>
              <input
                aria-label="Время старта"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full rounded-xl border bg-surface-base px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                data-testid="schedule-datetime-input"
              />
              <textarea
                aria-label="Причина (audit-log)"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Например: проверки пройдены, отправка по плану майского ретеншна"
                className="w-full rounded-xl border bg-surface-base px-3 py-2 text-sm placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                data-testid="schedule-reason-textarea"
              />
              <p className="text-xs text-text-muted text-right">
                {trimmed.length} / 500
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Отмена</AlertDialogCancel>
          <Button
            disabled={!canSubmit}
            onClick={handleConfirm}
            data-testid="schedule-confirm-button"
          >
            {isPending ? 'Планируем...' : 'Запланировать'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
