'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils'

const EXIT_REASONS = ['Не пользуюсь', 'Перешёл на другой сервис', 'Не хватает функций', 'Дорого', 'Другое']

interface Props {
  trigger: React.ReactNode
  /** Show a 1-question "почему уходите?" exit-survey before confirm (free churn analytics). */
  withExitSurvey?: boolean
}

export function DeleteAccountDialog({ trigger, withExitSurvey }: Props) {
  const [open, setOpen] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const [reason, setReason] = useState<string | null>(null)
  const { setUser } = useAuthStore()

  const mutation = useMutation({
    mutationFn: authApi.deleteAccount,
    onSuccess: (res) => {
      // Record the churn reason only once the deletion actually succeeded — firing on click would
      // log a reason for deletions that were rate-limited / errored, polluting the funnel.
      if (withExitSurvey) track('account_delete_reason', { reason: reason ?? 'не указано' })
      const updatedUser = res.data.data
      if (updatedUser) setUser(updatedUser)
      setOpen(false)
      setInputValue('')
      const scheduledAt = updatedUser?.deletionScheduledAt
        ? new Date(updatedUser.deletionScheduledAt).toLocaleDateString('ru-RU')
        : undefined
      toast.success(
        scheduledAt
          ? `Аккаунт будет удалён ${scheduledAt}. Можно восстановить в профиле.`
          : 'Запрос на удаление аккаунта принят.',
      )
    },
    onError: (err: unknown) => {
      const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      if (message) {
        toast.error(message)
      } else {
        toast.error('Не удалось удалить аккаунт')
      }
    },
  })

  return (
    <AlertDialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setInputValue(''); setReason(null) } }}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Удалить аккаунт?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              <p>
                Аккаунт будет деактивирован и удалён через 30 дней. Вы можете восстановить его
                до этой даты.
              </p>
              {withExitSurvey && (
                <div className="space-y-2">
                  <p className="text-sm">Почему вы уходите? (необязательно)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {EXIT_REASONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setReason((cur) => (cur === r ? null : r))}
                        className={cn(
                          'rounded-full border px-3 py-1 text-[12px] transition-colors',
                          reason === r
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border-rest text-foreground/70 hover:bg-surface-tinted',
                        )}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <p className="text-sm">
                Для подтверждения введите <strong>DELETE</strong>:
              </p>
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="DELETE"
                className="rounded-xl"
                data-testid="delete-confirm-input"
              />
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Отмена</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={inputValue !== 'DELETE' || mutation.isPending}
            onClick={() => mutation.mutate()}
            data-testid="delete-confirm-button"
          >
            {mutation.isPending ? 'Удаляем...' : 'Удалить аккаунт'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
