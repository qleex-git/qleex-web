import type { PaymentMode } from '@/types/api'

/**
 * Display-only fallback for deposit percentage.
 * Authoritative value lives on the backend (app.payments.deposit-percent).
 * This is used ONLY for preview/display until backend exposes breakdown fields on BookingDto.
 */
export const DEFAULT_DEPOSIT_PERCENT_FALLBACK = 0.2

export interface PaymentBreakdown {
  mode: PaymentMode
  total: number
  /** Amount charged to card immediately (deposit for DEPOSIT_PLUS_CASH, 0 for FULL_CARD) */
  cardNow: number
  /** Amount charged to card after visit (full amount for FULL_CARD, 0 for DEPOSIT_PLUS_CASH) */
  cardAfter: number
  /** Cash amount paid directly to master */
  cashToMaster: number
}

/**
 * Calculates payment breakdown for display purposes.
 * All amounts are in rubles (integer).
 *
 * @param totalRub - service price in rubles
 * @param paymentMode - selected payment mode (defaults to DEPOSIT_PLUS_CASH)
 * @param depositPercent - deposit fraction (defaults to DEFAULT_DEPOSIT_PERCENT_FALLBACK)
 */
export function getPaymentBreakdown(
  totalRub: number,
  paymentMode?: PaymentMode | null,
  depositPercent: number = DEFAULT_DEPOSIT_PERCENT_FALLBACK,
): PaymentBreakdown {
  const mode: PaymentMode = paymentMode ?? 'DEPOSIT_PLUS_CASH'

  if (mode === 'FULL_CARD') {
    return { mode, total: totalRub, cardNow: 0, cardAfter: totalRub, cashToMaster: 0 }
  }

  const deposit = Math.round(totalRub * depositPercent)
  const remainder = totalRub - deposit

  return { mode, total: totalRub, cardNow: deposit, cardAfter: 0, cashToMaster: remainder }
}

/**
 * Returns localized label for the payment breakdown.
 * Used in BookingSheet confirm step and BookingDetailSheet.
 *
 * @param discountRub - promo discount in rubles (FULL_CARD only, ignored for DEPOSIT_PLUS_CASH)
 */
export function getPaymentBreakdownLabel(breakdown: PaymentBreakdown, discountRub?: number): string {
  if (breakdown.mode === 'FULL_CARD') {
    if (discountRub && discountRub > 0) {
      const charged = Math.max(0, breakdown.total - discountRub)
      return `${charged} \u20BD \u00B7 Скидка ${discountRub} \u20BD \u00B7 Списание после визита`
    }
    return `${breakdown.total} \u20BD \u00B7 Списание после визита`
  }
  return `${breakdown.cardNow} \u20BD предоплата \u00B7 ${breakdown.cashToMaster} \u20BD мастеру наличными`
}

const PAYMENT_MODE_LABELS: Record<string, string> = {
  FULL_CARD: 'Картой целиком',
  DEPOSIT_PLUS_CASH: 'Предоплата + наличные',
}

export function getPaymentModeLabel(mode?: string | null): string | null {
  if (!mode) return null
  return PAYMENT_MODE_LABELS[mode] ?? null
}
