'use client'

import { useState } from 'react'
import { AlertCircle, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  usePendingPhoneChange,
  useCancelPhoneChange,
} from '@/hooks/usePhoneManagement'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { toast } from 'sonner'

/**
 * Stage-3-tail banner — surfaces an active pending phone change (24h
 * revert window) so the user can cancel from the authenticated UI
 * instead of having to find the SMS revert link.
 *
 * Mounts inside `/profile/security` above the phone section. Gated on
 * the same `isPhoneManagementEnabled()` flag as the rest of the
 * surface — the parent page is responsible for the flag check.
 *
 * Rendering behaviour:
 *  - useQuery returns `data: null` when no active change → render
 *    nothing (no banner, no skeleton — a skeleton would flash on
 *    every page-load for users in the steady state).
 *  - Active change → yellow disclosure card with masked numbers, a
 *    countdown to `revertExpiresAt`, and a "Отменить смену" CTA.
 *  - Cancel mutation success → toast + react-query invalidation cascades:
 *    the banner disappears and the security page repaints with the
 *    restored old phone.
 */
export function PendingPhoneChangeBanner() {
  const { data: pending } = usePendingPhoneChange()
  const cancel = useCancelPhoneChange()
  const setUser = useAuthStore((s) => s.setUser)
  const [confirmOpen, setConfirmOpen] = useState(false)

  if (!pending) return null

  // TODO(i18n): locale + tz currently hardcoded to ru-RU; format swaps if
  // the app ever ships a non-RU UI surface. Browser-tz is correct
  // user-side (uses Intl default). Until that day, RU is the right
  // default for the target audience.
  const expiresAt = new Date(pending.revertExpiresAt)
  const expiresLocal = expiresAt.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  async function handleCancel() {
    if (cancel.isPending) return
    setConfirmOpen(false)
    try {
      await cancel.mutateAsync()
      // The auth-store `user.phone` is NOT driven by React Query — refresh
      // it directly so the security page repaints with the restored old
      // number. Stage-3-tail review HIGH closure (the previous
      // `qc.invalidateQueries(['me'])` call was a no-op since no useQuery
      // subscribes to that key).
      const me = await authApi.whoami()
      const fresh = me.data.data
      if (fresh) setUser(fresh)
      toast.success('Смена номера отменена — номер восстановлен')
    } catch {
      // toast already fired via handleMutationError in the hook
    }
  }

  return (
    <section
      data-testid="pending-phone-change-banner"
      className="mt-4 rounded-2xl border border-state-warning/30 bg-state-warning/5 p-5"
    >
      <div className="mb-3 flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-state-warning/15 text-state-warning">
          <AlertCircle size={18} />
        </div>
        <div className="flex-1 space-y-1">
          <h3 className="font-medium text-foreground">Активная смена номера</h3>
          <p className="text-sm text-text-secondary">
            Текущий номер <span className="font-mono">{pending.newPhoneMasked}</span> был установлен
            вместо <span className="font-mono">{pending.oldPhoneMasked}</span>.
          </p>
          <p className="flex items-center gap-1.5 text-xs text-text-muted">
            <Clock size={12} className="shrink-0" />
            Можно вернуть старый номер до <span className="font-medium">{expiresLocal}</span>
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setConfirmOpen(true)}
        disabled={cancel.isPending}
        data-testid="pending-phone-change-cancel"
        className="w-full sm:w-auto"
      >
        {cancel.isPending ? 'Отменяем…' : 'Отменить смену'}
      </Button>

      {/* Radix AlertDialog instead of window.confirm — keyboard-focus-trap,
          screen-reader labels, design-system styling, and works correctly
          in Telegram WebView (which historically swallowed bare confirm).
          Stage-3-tail review HIGH closure. */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Отменить смену номера?</AlertDialogTitle>
            <AlertDialogDescription>
              Номер будет возвращён на {pending.oldPhoneMasked}. Это действие нельзя будет отменить.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Не отменять</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancel}
              data-testid="pending-phone-change-confirm"
            >
              Отменить смену
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
