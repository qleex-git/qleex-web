'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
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
  title: string
  description: string
  confirmWord?: string
  mutationFn: () => Promise<unknown>
  queryKeysToInvalidate: string[][]
  successMessage: string
}

export function DeleteProfileDialog({
  trigger,
  title,
  description,
  confirmWord = 'УДАЛИТЬ',
  mutationFn,
  queryKeysToInvalidate,
  successMessage,
}: Props) {
  const [open, setOpen] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const qc = useQueryClient()

  const mutation = useMutation({
    mutationFn,
    onSuccess: () => {
      queryKeysToInvalidate.forEach(key => qc.invalidateQueries({ queryKey: key }))
      setOpen(false)
      setInputValue('')
      toast.success(successMessage)
    },
    onError: (err: unknown) => {
      const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      toast.error(message ?? 'Не удалось выполнить запрос')
    },
  })

  return (
    <AlertDialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setInputValue('') }}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2 py-2">
          <p className="text-[13px] text-foreground/60">
            Введите <strong>{confirmWord}</strong> для подтверждения:
          </p>
          <Input
            value={inputValue}
            onChange={e => setInputValue(e.target.value)}
            placeholder={confirmWord}
            data-testid="delete-confirm-input"
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel>Отмена</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={inputValue !== confirmWord || mutation.isPending}
            onClick={() => mutation.mutate()}
            data-testid="delete-confirm-btn"
          >
            {mutation.isPending ? 'Удаление...' : 'Удалить'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
