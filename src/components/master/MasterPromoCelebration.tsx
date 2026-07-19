'use client'

import { Gift, X } from 'lucide-react'

interface MasterPromoCelebrationProps {
  visible: boolean
  feePromotionEndsAt: string | null | undefined
  onDismiss: () => void
}

function formatPromoEnd(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
}

/**
 * One-time onboarding delight: shown the first time a master with an active
 * 0%-promo window visits their dashboard. Mirrors ProfileCompleteCelebration's
 * visual weight so it feels native, but uses the brand violet+gold gradient
 * so the «promo» moment reads as different from the «profile complete» moment.
 */
export function MasterPromoCelebration({
  visible,
  feePromotionEndsAt,
  onDismiss,
}: MasterPromoCelebrationProps) {
  if (!visible) return null

  const endLabel = formatPromoEnd(feePromotionEndsAt)

  return (
    <div
      data-testid="master-promo-celebration"
      className="relative rounded-2xl border border-violet-200/60 dark:border-violet-800/40 bg-gradient-to-br from-violet-50 via-fuchsia-50 to-amber-50 dark:from-violet-950/30 dark:via-fuchsia-950/20 dark:to-amber-950/20 p-5 space-y-2"
    >
      <button
        onClick={onDismiss}
        className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-lg text-text-muted hover:text-foreground hover:bg-surface-tinted transition-colors"
        aria-label="Закрыть"
        data-testid="promo-celebration-dismiss"
      >
        <X size={16} />
      </button>

      <div className="flex items-center gap-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 dark:bg-violet-900/40">
          <Gift size={20} className="text-violet-600 dark:text-violet-400" />
        </div>
        <h3 className="font-semibold text-violet-900 dark:text-violet-200">
          Первые 90 дней — 0% комиссия
        </h3>
      </div>

      <p className="text-sm text-violet-900/80 dark:text-violet-300/80">
        Это наш способ сказать спасибо за ранний выбор Qleex.{endLabel ? ` Промо до ${endLabel}.` : ''}
      </p>
    </div>
  )
}
