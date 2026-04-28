'use client'

import { cn } from '@/lib/utils'
import { getPaymentBreakdown } from '@/features/bookings/paymentBreakdown'
import { showPaymentProcessingUi } from '@/lib/payment-visibility'
import type { PaymentMode } from '@/types/api'

interface PaymentModeSelectorProps {
  value: PaymentMode
  onChange: (mode: PaymentMode) => void
  servicePrice: number
}

export function PaymentModeSelector({ value, onChange, servicePrice }: PaymentModeSelectorProps) {
  if (!showPaymentProcessingUi()) return null
  const fullCard = getPaymentBreakdown(servicePrice, 'FULL_CARD')
  const depositCash = getPaymentBreakdown(servicePrice, 'DEPOSIT_PLUS_CASH')

  return (
    <div data-testid="payment-mode-selector" className="space-y-2">
      <p className="text-sm font-medium">Способ оплаты</p>

      <button
        aria-label="Всё картой"
        type="button"
        data-testid="payment-mode-full-card"
        onClick={() => onChange('FULL_CARD')}
        className={cn(
          'w-full text-left rounded-xl border p-3 transition-all',
          value === 'FULL_CARD'
            ? 'border-primary bg-primary/5'
            : 'hover:border-primary/40',
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-medium">Всё картой</p>
            <p className="text-xs text-text-muted mt-0.5">
              Списание после визита
            </p>
          </div>
          <span className="text-sm font-semibold shrink-0">{fullCard.total} &#8381;</span>
        </div>
      </button>

      <button
        aria-label="Предоплата + наличные"
        type="button"
        data-testid="payment-mode-deposit-cash"
        onClick={() => onChange('DEPOSIT_PLUS_CASH')}
        className={cn(
          'w-full text-left rounded-xl border p-3 transition-all',
          value === 'DEPOSIT_PLUS_CASH'
            ? 'border-primary bg-primary/5'
            : 'hover:border-primary/40',
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-medium">Предоплата + наличные</p>
            <p className="text-xs text-text-muted mt-0.5">
              {depositCash.cardNow} &#8381; сейчас + {depositCash.cashToMaster} &#8381; мастеру
            </p>
          </div>
          <span className="text-sm font-semibold shrink-0">{depositCash.total} &#8381;</span>
        </div>
      </button>
    </div>
  )
}
