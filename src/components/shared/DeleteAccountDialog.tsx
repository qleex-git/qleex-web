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

interface Props {
  trigger: React.ReactNode
}

export function DeleteAccountDialog({ trigger }: Props) {
  const [open, setOpen] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const { setUser } = useAuthStore()

  const mutation = useMutation({
    mutationFn: authApi.deleteAccount,
    onSuccess: (res) => {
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
    <AlertDialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setInputValue('') }}>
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
