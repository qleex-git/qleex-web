'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { toast } from 'sonner'
import { PendingProfileDeletionBanner } from '@/components/shared/PendingProfileDeletionBanner'
import { DeleteProfileDialog } from '@/components/shared/DeleteProfileDialog'

/** Master profile lifecycle — pause/resume + delete (30-day grace). Lives in the Приватность tab. */
export function MasterProfileLifecycleSection() {
  const qc = useQueryClient()
  const { data: profile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then(r => r.data.data),
    staleTime: 30_000,
    retry: false, // a no-profile master 404s — don't retry-storm the shared ['master','me'] query
  })

  const deactivate = useMutation({
    mutationFn: mastersApi.deactivateProfile,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['master', 'me'] }); toast.success('Профиль приостановлен') },
    onError: (err: unknown) => { toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Ошибка') },
  })

  const activate = useMutation({
    mutationFn: mastersApi.activateProfile,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['master', 'me'] }); toast.success('Профиль возобновлён') },
    onError: (err: unknown) => { toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Ошибка') },
  })

  if (!profile) return null

  const hasDeletionPending = profile.deletionRequestedAt != null && profile.deletionFinalizedAt == null
  const deletionScheduledAt = hasDeletionPending && profile.deletionRequestedAt
    ? new Date(new Date(profile.deletionRequestedAt).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
    : null

  return (
    <div className="space-y-3">
      {hasDeletionPending && deletionScheduledAt && (
        <PendingProfileDeletionBanner
          scheduledAt={deletionScheduledAt}
          entityLabel="профиль мастера"
          restoreFn={mastersApi.restoreProfile}
          queryKeysToInvalidate={[['master', 'me']]}
        />
      )}

      {!hasDeletionPending && (
        <div className="rounded-2xl border border-border-rest bg-white p-4 flex items-center justify-between">
          <div>
            <p className="text-[14px] font-medium text-foreground">
              {profile.isActive ? 'Профиль активен' : 'Профиль приостановлен'}
            </p>
            <p className="text-[12px] text-foreground/50">
              {profile.isActive
                ? 'Профиль виден в каталоге, слоты доступны для записи'
                : 'Профиль скрыт из каталога, новые записи недоступны'}
            </p>
          </div>
          <button
            onClick={() => profile.isActive ? deactivate.mutate() : activate.mutate()}
            disabled={deactivate.isPending || activate.isPending}
            className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-medium transition-colors disabled:opacity-50 ${
              profile.isActive
                ? 'border border-border-rest text-foreground/60 hover:bg-surface-tinted'
                : 'bg-primary text-white hover:bg-primary/90'
            }`}
          >
            {profile.isActive ? 'Приостановить' : 'Возобновить'}
          </button>
        </div>
      )}

      {!hasDeletionPending && (
        <DeleteProfileDialog
          trigger={
            <button className="flex w-full items-center justify-center gap-2 rounded-xl border border-state-error/20 py-3 text-[13px] font-medium text-state-error/60 transition-colors hover:bg-state-error/5">
              Удалить профиль мастера
            </button>
          }
          title="Удалить профиль мастера"
          description="Профиль будет удалён через 30 дней. За это время можно отменить удаление. Все данные профиля, портфолио и расписание будут удалены безвозвратно."
          mutationFn={mastersApi.requestProfileDeletion}
          queryKeysToInvalidate={[['master', 'me']]}
          successMessage="Удаление профиля запланировано. Можно отменить в течение 30 дней."
        />
      )}
    </div>
  )
}
