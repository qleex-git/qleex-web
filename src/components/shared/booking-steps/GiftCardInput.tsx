'use client'

import { useState } from 'react'
import { FormError, fieldErrorProps } from '@/components/ui/form-error'
import { giftCardsApi } from '@/lib/api'
import { track } from '@/lib/analytics'
import { showGiftCardsUi } from '@/lib/payment-visibility'
import { Gift, X, Loader2 } from 'lucide-react'

export function GiftCardInput({
  applied,
  deduction,
  onApply,
  onClear,
  disabled,
}: {
  applied: string | null
  deduction: number
  onApply: (code: string, deduction: number) => void
  onClear: () => void
  disabled?: boolean
}) {
  const [code, setCode] = useState('')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Offline Settlement Mode — defense-in-depth after hooks.
  if (!showGiftCardsUi()) return null

  async function handleCheck() {
    if (!code.trim()) return
    setChecking(true)
    setError(null)
    try {
      const res = await giftCardsApi.check(code.trim())
      const result = res.data?.data
      if (!result || result.balance <= 0) {
        setError('Сертификат недействителен или израсходован')
        return
      }
      if (result.redeemed === false) {
        setError('Сертификат ещё не активирован')
        return
      }
      onApply(code.trim(), result.balance)
      track('gift_card_applied', { balance: result.balance })
    } catch {
      setError('Не удалось проверить сертификат')
    } finally {
      setChecking(false)
    }
  }

  if (applied) {
    return (
      <div data-testid="gift-card-applied" className="flex items-center justify-between rounded-xl border border-state-success/30 bg-state-success/5 px-4 py-3">
        <div>
          <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
            <Gift size={14} className="text-state-success" />
            Сертификат применён
          </span>
          <p className="mt-0.5 text-xs text-text-muted">
            Будет списано до {deduction} ₽
          </p>
        </div>
        <button
          onClick={onClear}
          disabled={disabled}
          className="flex h-7 w-7 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-tinted hover:text-foreground"
          aria-label="Убрать сертификат"
        >
          <X size={14} />
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          aria-label="Код сертификата"
          data-testid="gift-card-input"
          type="text"
          value={code}
          onChange={(e) => { setCode(e.target.value); setError(null) }}
          placeholder="Код сертификата"
          disabled={disabled || checking}
          {...fieldErrorProps(!!error, 'gift-card-error')}
          className="flex-1 rounded-xl border border-border-rest bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/20 disabled:opacity-50 aria-invalid:border-state-error"
        />
        <button
          data-testid="gift-card-apply-btn"
          onClick={handleCheck}
          disabled={!code.trim() || checking || disabled}
          className="shrink-0 rounded-xl border border-border-rest bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-tinted disabled:opacity-40"
        >
          {checking ? <Loader2 size={14} className="animate-spin" /> : 'Применить'}
        </button>
      </div>
      <FormError id="gift-card-error" className="px-1 text-xs">{error}</FormError>
    </div>
  )
}
