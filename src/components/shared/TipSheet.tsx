'use client'

import { useState, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormError, fieldErrorProps } from '@/components/ui/form-error'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTipMaster } from '@/hooks/useTips'
import { useCards } from '@/hooks/useCards'
import { CardSelector } from '@/components/shared/CardSelector'
import { getDeviceId } from '@/lib/device-id'
import { showTipsUi } from '@/lib/payment-visibility'

const TIP_MIN = 50
const PRESETS = [5, 10, 20]

interface TipSheetProps {
  bookingId: string
  servicePrice: number
  maxTipAmount: number
  onSuccess: () => void
  onSkip: () => void
}

export function TipSheet({ bookingId, servicePrice, maxTipAmount, onSuccess, onSkip }: TipSheetProps) {
  const [selected, setSelected] = useState<number | 'custom' | null>(null)
  const [customAmount, setCustomAmount] = useState('')
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)
  const [saveNewCard, setSaveNewCard] = useState(false)
  const tip = useTipMaster()
  // Belt-and-suspenders: TipSheet is lazy-mounted only when showTipsUi() is
  // true (BookingActionsSection gates the trigger button), so in practice
  // this always has the same value as showTipsUi(). Still pass it to useCards
  // so a future unguarded caller cannot trigger the GET /payment-methods.
  const { data: savedCards = [] } = useCards({ enabled: showTipsUi() })

  const presets = useMemo(
    () =>
      PRESETS.map((p) => ({ percent: p, amount: Math.round(servicePrice * p / 100) }))
        .filter((p) => p.amount >= TIP_MIN && p.amount <= maxTipAmount),
    [servicePrice, maxTipAmount],
  )

  // Offline Settlement Mode — defense-in-depth after hooks (Rules of Hooks).
  // Caller (BookingDetailSheet) gates mount; this protects unwrapped sites.
  if (!showTipsUi()) return null

  const resolvedAmount = selected === 'custom'
    ? parseInt(customAmount, 10) || 0
    : typeof selected === 'number' ? selected : 0

  const customError = selected === 'custom' && customAmount
    ? resolvedAmount < TIP_MIN
      ? `Минимум ${TIP_MIN}₽`
      : resolvedAmount > maxTipAmount
        ? `Максимум ${maxTipAmount.toLocaleString('ru-RU')}₽`
        : null
    : null

  const canSubmit = resolvedAmount >= TIP_MIN && resolvedAmount <= maxTipAmount && !tip.isPending

  function handleSubmit() {
    if (!canSubmit) return
    tip.mutate(
      {
        bookingId,
        amountRubles: resolvedAmount,
        ...(selectedCardId ? { savedPaymentMethodId: selectedCardId, deviceId: getDeviceId() } : {}),
      },
      { onSuccess },
    )
  }

  return (
    <div className="space-y-5 py-2">
      <div className="text-center">
        <p className="text-base font-semibold">Понравился визит?</p>
        <p className="text-sm text-text-muted mt-0.5">Поддержите мастера чаевыми</p>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-2 justify-center">
        {presets.map((p) => (
          <button
            key={p.percent}
            type="button"
            data-testid={`preset-${p.percent}`}
            className={cn(
              'rounded-xl border px-4 py-2 text-sm transition-colors',
              selected === p.amount
                ? 'border-primary bg-primary/10 text-primary font-semibold'
                : 'border-border hover:border-primary/50',
            )}
            onClick={() => { setSelected(p.amount); setCustomAmount('') }}
          >
            <span className="block">{p.percent}%</span>
            <span className="block text-xs text-text-muted">{p.amount}₽</span>
          </button>
        ))}
        <button
          type="button"
          data-testid="preset-custom"
          className={cn(
            'rounded-xl border px-4 py-2 text-sm transition-colors',
            selected === 'custom'
              ? 'border-primary bg-primary/10 text-primary font-semibold'
              : 'border-border hover:border-primary/50',
          )}
          onClick={() => setSelected('custom')}
        >
          Своя сумма
        </button>
      </div>

      {/* Custom input */}
      {selected === 'custom' && (
        <div className="space-y-1.5">
          <div className="relative">
            <Input
              data-testid="custom-amount-input"
              type="number"
              inputMode="numeric"
              min={TIP_MIN}
              max={maxTipAmount}
              placeholder={String(TIP_MIN)}
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value.replace(/\D/g, ''))}
              {...fieldErrorProps(!!customError, 'tip-custom-error')}
              className="pr-8 rounded-xl"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-text-muted">₽</span>
          </div>
          {customError ? (
            <FormError id="tip-custom-error" data-testid="custom-error" className="text-xs">{customError}</FormError>
          ) : (
            <p className="text-xs text-text-muted">
              Максимум: {maxTipAmount.toLocaleString('ru-RU')}₽
            </p>
          )}
        </div>
      )}

      {/* Card selection */}
      {savedCards.length > 0 && (
        <CardSelector
          cards={savedCards}
          selectedCardId={selectedCardId}
          onSelectCard={setSelectedCardId}
          saveNewCard={saveNewCard}
          onSaveNewCardChange={setSaveNewCard}
        />
      )}

      {/* Submit */}
      <Button
        data-testid="tip-submit"
        className="w-full rounded-xl"
        disabled={!canSubmit}
        onClick={handleSubmit}
      >
        {tip.isPending
          ? <><Loader2 className="size-4 animate-spin mr-1.5" />Отправляем...</>
          : resolvedAmount > 0
            ? `Отправить чаевые ${resolvedAmount}₽`
            : 'Отправить чаевые'}
      </Button>

      {/* Skip */}
      <button
        type="button"
        data-testid="tip-skip"
        className="block w-full text-center text-sm text-text-muted hover:text-foreground transition-colors"
        onClick={onSkip}
      >
        Пропустить
      </button>
      <p className="text-center text-xs text-text-muted">
        Чаевые полностью добровольны
      </p>
    </div>
  )
}
