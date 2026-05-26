'use client'

import { AlertCircle, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  usePendingPhoneChange,
  useCancelPhoneChange,
} from '@/hooks/usePhoneManagement'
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

  if (!pending) return null

  const expiresAt = new Date(pending.revertExpiresAt)
  const expiresLocal = expiresAt.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  async function handleCancel() {
    if (cancel.isPending) return
    const ok = window.confirm(
      `Отменить смену номера и вернуться к старому?\nЭто действие нельзя будет отменить.`,
    )
    if (!ok) return
    try {
      await cancel.mutateAsync()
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
        onClick={handleCancel}
        disabled={cancel.isPending}
        data-testid="pending-phone-change-cancel"
        className="w-full sm:w-auto"
      >
        {cancel.isPending ? 'Отменяем…' : 'Отменить смену'}
      </Button>
    </section>
  )
}
