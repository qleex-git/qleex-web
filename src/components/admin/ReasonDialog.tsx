'use client'

import { useState } from 'react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'

interface ReasonDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  actionLabel: string
  actionVariant?: 'default' | 'destructive'
  isPending?: boolean
  onConfirm: (reason: string) => void
}

export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  actionLabel,
  actionVariant = 'default',
  isPending = false,
  onConfirm,
}: ReasonDialogProps) {
  const [reason, setReason] = useState('')

  const trimmed = reason.trim()
  const canSubmit = trimmed.length >= 5 && !isPending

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
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              <p>{description}</p>
              <textarea
                aria-label="Причина"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Укажите причину..."
                className="w-full rounded-xl border bg-surface-base px-3 py-2 text-sm text-foreground placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                data-testid="reason-textarea"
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
            variant={actionVariant}
            disabled={!canSubmit}
            onClick={handleConfirm}
            data-testid="reason-confirm-button"
          >
            {isPending ? 'Обработка...' : actionLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
