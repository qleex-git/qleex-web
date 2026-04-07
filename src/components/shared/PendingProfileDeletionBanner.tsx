'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'

interface Props {
  scheduledAt: string
  entityLabel: string  // "профиль мастера" | "салон"
  restoreFn: () => Promise<unknown>
  queryKeysToInvalidate: string[][]
}

export function PendingProfileDeletionBanner({ scheduledAt, entityLabel, restoreFn, queryKeysToInvalidate }: Props) {
  const qc = useQueryClient()

  const restore = useMutation({
    mutationFn: restoreFn,
    onSuccess: () => {
      queryKeysToInvalidate.forEach(key => qc.invalidateQueries({ queryKey: key }))
      toast.success(`${entityLabel.charAt(0).toUpperCase() + entityLabel.slice(1)} восстановлен`)
    },
    onError: (err: unknown) => {
      const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      toast.error(message ?? 'Не удалось восстановить')
    },
  })

  const dateStr = new Date(scheduledAt).toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'long', year: 'numeric',
  })

  return (
    <div data-testid="pending-deletion-banner" className="rounded-2xl border border-state-error/20 bg-state-error/5 p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <AlertTriangle size={16} className="text-state-error shrink-0" />
        <p className="text-[14px] font-medium text-state-error">
          Удаление {entityLabel} запланировано на {dateStr}
        </p>
      </div>
      <p className="text-[12px] text-foreground/50">
        Все данные будут удалены безвозвратно. Вы можете отменить удаление до указанной даты.
      </p>
      <button
        onClick={() => restore.mutate()}
        disabled={restore.isPending}
        className="rounded-full border border-state-error/30 px-4 py-2.5 text-[13px] font-medium text-state-error transition-colors hover:bg-state-error/10 disabled:opacity-50"
      >
        {restore.isPending ? 'Восстановление...' : 'Отменить удаление'}
      </button>
    </div>
  )
}
