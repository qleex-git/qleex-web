'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { toast } from 'sonner'
import { PendingProfileDeletionBanner } from '@/components/shared/PendingProfileDeletionBanner'
import { DeleteProfileDialog } from '@/components/shared/DeleteProfileDialog'

const SUPPORT_BLOCKED_MAILTO = 'mailto:hello@qleex.com?subject=' + encodeURIComponent('Разблокировка профиля')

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

  // The own-profile DTO serializes its self-pause flag as JSON `active` (backend
  // @JsonProperty("active")) — NOT `isActive` (that key only exists on the ADMIN dto). Reading the wrong
  // key made the card always think the profile was paused and offer a «Возобновить» the backend then
  // rejected with «Профиль уже активен». This is the field-name bug behind that toast.
  const active = profile.active
  // Admin moderation BLOCKED is a SEPARATE axis from self-pause: a master can't self-resume an admin
  // block, so the pause/resume toggle is meaningless there. Show a support route instead of a button
  // that no-ops/erros against the block (the global MasterModerationAlert carries the full details).
  const blockedByAdmin = profile.moderationStatus === 'BLOCKED'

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

      {!hasDeletionPending && blockedByAdmin && (
        <div data-testid="lifecycle-blocked" className="rounded-2xl border border-state-error/20 bg-state-error/5 p-4">
          <p className="text-[14px] font-medium text-state-error">Профиль заблокирован администрацией</p>
          <p className="mt-0.5 text-[12px] text-foreground/60">
            Профиль скрыт из каталога, новые записи недоступны. Снять блокировку может только поддержка —
            самостоятельное возобновление недоступно.
          </p>
          <a
            href={SUPPORT_BLOCKED_MAILTO}
            className="mt-3 inline-flex items-center rounded-full border border-state-error/30 px-4 py-2 text-[13px] font-medium text-state-error transition-colors hover:bg-state-error/10"
          >
            Написать в поддержку
          </a>
        </div>
      )}

      {!hasDeletionPending && !blockedByAdmin && (
        <div className="rounded-2xl border border-border-rest bg-white p-4 flex items-center justify-between">
          <div>
            <p className="text-[14px] font-medium text-foreground">
              {active ? 'Профиль активен' : 'Профиль приостановлен'}
            </p>
            <p className="text-[12px] text-foreground/50">
              {active
                ? 'Профиль виден в каталоге, слоты доступны для записи'
                : 'Профиль скрыт из каталога, новые записи недоступны'}
            </p>
          </div>
          <button
            data-testid="lifecycle-toggle"
            onClick={() => (active ? deactivate.mutate() : activate.mutate())}
            disabled={deactivate.isPending || activate.isPending}
            className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-medium transition-colors disabled:opacity-50 ${
              active
                ? 'border border-border-rest text-foreground/60 hover:bg-surface-tinted'
                : 'bg-primary text-white hover:bg-primary/90'
            }`}
          >
            {active ? 'Приостановить' : 'Возобновить'}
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
