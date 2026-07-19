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
import { cn } from '@/lib/utils'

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
  /**
   * Optional consequence copy rendered as a prominent banner above the inputs,
   * so the operator sees the impact of the action before confirming.
   */
  impact?: string
  impactTone?: 'warning' | 'danger'
  onConfirm: (reason: string, category?: string) => void
}

const IMPACT_TONE_CLASS: Record<'warning' | 'danger', string> = {
  warning: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200',
  danger: 'border-red-300 bg-red-50 text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-200',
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
  impact,
  impactTone = 'warning',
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
              {impact && (
                <div className={cn('rounded-xl border px-3 py-2 text-sm font-medium', IMPACT_TONE_CLASS[impactTone])}>
                  {impact}
                </div>
              )}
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
