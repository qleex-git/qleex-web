'use client'

import { useMutation } from '@tanstack/react-query'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { toast } from 'sonner'
import { TriangleAlert } from 'lucide-react'
import type { User } from '@/types/api'

interface Props {
  user: User
}

export function PendingDeletionBanner({ user }: Props) {
  const { setUser } = useAuthStore()

  const restore = useMutation({
    mutationFn: authApi.restoreAccount,
    onSuccess: (res) => {
      const updatedUser = res.data.data
      if (updatedUser) setUser(updatedUser)
      toast.success('Аккаунт восстановлен')
    },
    onError: () => toast.error('Не удалось восстановить аккаунт'),
  })

  if (user.status !== 'PENDING_DELETION') return null

  const scheduledDate = user.deletionScheduledAt
    ? new Date(user.deletionScheduledAt).toLocaleDateString('ru-RU')
    : null

  return (
    <div
      data-testid="pending-deletion-banner"
      className="mb-4 rounded-2xl border border-state-error/30 bg-state-error/5 p-4 flex items-start gap-3"
    >
      <TriangleAlert size={18} className="text-state-error mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0 space-y-2">
        <p className="text-[14px] font-medium text-state-error">
          {scheduledDate
            ? `Аккаунт будет удалён ${scheduledDate}.`
            : 'Аккаунт запланирован к удалению.'}
        </p>
        <button
          className="rounded-xl border border-state-error/30 px-3 py-1.5 text-[13px] font-medium text-state-error transition-colors hover:bg-state-error/10 disabled:opacity-50"
          disabled={restore.isPending}
          onClick={() => restore.mutate()}
          data-testid="restore-account-button"
        >
          {restore.isPending ? 'Восстанавливаем...' : 'Восстановить'}
        </button>
      </div>
    </div>
  )
}
