'use client'

import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

/**
 * Phase A2 — shared destructive-action confirmation. Replaces bare
 * `window.confirm()` calls across the app (a11y regression vs Radix,
 * unreliable inside Telegram WebView per Stage-3-tail review).
 *
 * **Stays open during mutation** so the user sees the spinner via
 * `pending`; a failed mutation doesn't auto-dismiss — caller decides
 * via `open`/`onOpenChange`. Plain Button replaces `AlertDialogAction`
 * (which closes synchronously on click) — same pattern as
 * `PendingPhoneChangeBanner`.
 *
 * **Mount-then-render**: `<AlertDialog open>` controls visibility from
 * parent state. Initial open=false; flip to true on the destructive
 * action click; flip back to false ONLY when mutation succeeds (or
 * user clicks Cancel).
 */
export interface ConfirmDestructiveDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Headline above the dialog body (e.g. "Удалить адрес?"). */
  title: string
  /** Body text — usually one-line context, can include the masked subject. */
  description: React.ReactNode
  /** Label on the destructive confirm button. */
  confirmLabel: string
  /** Label while mutation is pending (caller controls). */
  pendingLabel?: string
  /** Label on the cancel button. Default: "Отменить". */
  cancelLabel?: string
  /** Pending state: disables both buttons + swaps confirm label. */
  pending?: boolean
  /** Called when user clicks the destructive confirm. Async — keep dialog open via state. */
  onConfirm: () => void | Promise<void>
  /** Optional data-testid prefix; defaults to "confirm-destructive". */
  testId?: string
}

export function ConfirmDestructiveDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  pendingLabel,
  cancelLabel = 'Отменить',
  pending = false,
  onConfirm,
  testId = 'confirm-destructive',
}: ConfirmDestructiveDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent data-testid={`${testId}-dialog`}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending} data-testid={`${testId}-cancel`}>
            {cancelLabel}
          </AlertDialogCancel>
          {/* Plain Button (not AlertDialogAction) — Radix Action closes
              the dialog synchronously on click, which would dismiss the
              confirm UI before the mutation resolves. Keep dialog open
              during pending; caller flips `open=false` on success. */}
          <Button
            variant="destructive"
            disabled={pending}
            onClick={onConfirm}
            data-testid={`${testId}-confirm`}
          >
            {pending && pendingLabel ? pendingLabel : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
