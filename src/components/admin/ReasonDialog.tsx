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

interface ReasonCategory {
  value: string
  label: string
}

interface ReasonDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  actionLabel: string
  actionVariant?: 'default' | 'destructive'
  isPending?: boolean
  /**
   * Optional closed-enum category select rendered above the textarea. When
   * provided, BOTH a selected category and a non-blank note are required, and
   * the picked category is passed as the 2nd argument to onConfirm. Omit for
   * the legacy free-text-only callers (backward compatible).
   */
  categories?: ReasonCategory[]
  onConfirm: (reason: string, category?: string) => void
}

export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  actionLabel,
  actionVariant = 'default',
  isPending = false,
  categories,
  onConfirm,
}: ReasonDialogProps) {
  const [reason, setReason] = useState('')
  const [category, setCategory] = useState('')

  const trimmed = reason.trim()
  const hasCategories = !!categories && categories.length > 0
  const categoryOk = !hasCategories || category.length > 0
  const canSubmit = trimmed.length >= 5 && categoryOk && !isPending

  function reset() {
    setReason('')
    setCategory('')
  }

  function handleOpenChange(value: boolean) {
    if (!value) reset()
    onOpenChange(value)
  }

  function handleConfirm() {
    if (!canSubmit) return
    // Single-arg for legacy free-text callers; 2nd arg only when a category was picked.
    if (hasCategories) onConfirm(trimmed, category)
    else onConfirm(trimmed)
    reset()
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              <p>{description}</p>
              {hasCategories && (
                <select
                  aria-label="Категория"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border bg-surface-base px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  data-testid="reason-category-select"
                >
                  <option value="">Выберите причину…</option>
                  {categories!.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              )}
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
