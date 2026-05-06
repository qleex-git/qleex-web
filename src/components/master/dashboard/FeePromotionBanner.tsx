'use client'

import { Gift, Clock } from 'lucide-react'
import type { FeeStatus } from '@/types/api'

interface FeePromotionBannerProps {
  status: FeeStatus | undefined
}

/**
 * Always-visible countdown card while a master's 0%-promo is active.
 * Hides itself once the promo expires or for masters who never had one
 * (Founding lifetime, where platformFeePercent is already 0).
 *
 *   daysRemaining > 7   → neutral violet card («осталось N дней с 0%»)
 *   1 ≤ days ≤ 7        → amber warning («скоро завершится, дальше 5%»)
 *   0 / null            → hidden
 */
export function FeePromotionBanner({ status }: FeePromotionBannerProps) {
  if (!status) return null
  const days = status.daysRemaining
  if (days == null || days <= 0) return null

  const postPromoRate = status.platformFeePercent ?? 5
  const isWarning = days <= 7

  if (isWarning) {
    return (
      <div
        data-testid="fee-promotion-banner-warning"
        className="flex items-center gap-3 rounded-2xl border border-amber-200/70 dark:border-amber-700/50 bg-amber-50 dark:bg-amber-950/20 p-4"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-900/40">
          <Clock size={18} className="text-amber-700 dark:text-amber-300" />
        </div>
        <div className="space-y-0.5 text-sm">
          <p className="font-medium text-amber-900 dark:text-amber-200">
            Промо заканчивается через {days} {pluralizeDays(days)}
          </p>
          <p className="text-amber-800/80 dark:text-amber-300/80">
            Дальше — стандартные {formatRate(postPromoRate)}% с каждой успешной записи.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div
      data-testid="fee-promotion-banner"
      className="flex items-center gap-3 rounded-2xl border border-violet-200/60 dark:border-violet-800/40 bg-gradient-to-br from-violet-50 to-fuchsia-50 dark:from-violet-950/20 dark:to-fuchsia-950/20 p-4"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 dark:bg-violet-900/40">
        <Gift size={18} className="text-violet-600 dark:text-violet-400" />
      </div>
      <div className="space-y-0.5 text-sm">
        <p className="font-medium text-violet-900 dark:text-violet-200">
          Промо-период активен — 0% комиссия
        </p>
        <p className="text-violet-900/80 dark:text-violet-300/80">
          Осталось {days} {pluralizeDays(days)}.
        </p>
      </div>
    </div>
  )
}

function pluralizeDays(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'день'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'дня'
  return 'дней'
}

function formatRate(rate: number): string {
  return Number.isInteger(rate) ? rate.toString() : rate.toFixed(2).replace(/\.?0+$/, '')
}
