'use client'

import { useMutation } from '@tanstack/react-query'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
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
      className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 flex items-start gap-3"
    >
      <TriangleAlert size={18} className="text-destructive mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0 space-y-2">
        <p className="text-sm font-medium text-destructive">
          {scheduledDate
            ? `Аккаунт будет удалён ${scheduledDate}.`
            : 'Аккаунт запланирован к удалению.'}
        </p>
        <Button
          size="sm"
          variant="outline"
          className="rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10 h-8"
          disabled={restore.isPending}
          onClick={() => restore.mutate()}
          data-testid="restore-account-button"
        >
          {restore.isPending ? 'Восстанавливаем...' : 'Восстановить'}
        </Button>
      </div>
    </div>
  )
}
