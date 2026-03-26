'use client'

import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { CardSelector } from '@/components/shared/CardSelector'
import { PaymentModeSelector } from '@/features/bookings/PaymentModeSelector'
import { PromoCodeInput } from '@/features/bookings/PromoCodeInput'
import { GiftCardInput } from '@/components/shared/booking-steps/GiftCardInput'
import { PackageSelector } from '@/components/shared/booking-steps/PackageSelector'
import { Row } from '@/components/shared/booking-steps/Row'
import { cn } from '@/lib/utils'
import type { ConfirmViewModel, PaymentViewModel, PaymentActions } from './types'

interface BookingStepConfirmProps {
  viewModel: ConfirmViewModel
  payment: PaymentViewModel
  paymentActions: PaymentActions
  clientRequest: string
  isSubmitting: boolean
  isRedirecting: boolean
  serviceId: string
  masterId: string
  className?: string
  onClientRequestChange: (text: string) => void
  onConfirm: () => void
}

export function BookingStepConfirm({
  viewModel,
  payment,
  paymentActions,
  clientRequest,
  isSubmitting,
  isRedirecting,
  serviceId,
  masterId,
  className,
  onClientRequestChange,
  onConfirm,
}: BookingStepConfirmProps) {
  const { effectivePrice } = payment

  return (
    <div key="confirm" className={cn('space-y-4', className)}>
      {/* Summary */}
      <div className="rounded-2xl border border-border bg-secondary/30 p-4 space-y-3">
        <Row label="Мастер" value={viewModel.masterName} />
        <Row label="Услуга" value={viewModel.variantName ? `${viewModel.serviceTitle} — ${viewModel.variantName}` : viewModel.serviceTitle} />
        <Row label="Дата" value={viewModel.slotDate} />
        <Row label="Время" value={viewModel.slotTime} />
        {viewModel.price > 0 && <Row label="Стоимость" value={`${viewModel.price} ₽`} />}
      </div>

      {/* Card selector */}
      {effectivePrice > 0 && payment.savedCards.length > 0 && (
        <CardSelector
          cards={payment.savedCards}
          selectedCardId={payment.selectedCardId}
          onSelectCard={paymentActions.onCardSelect}
          saveNewCard={payment.saveNewCard}
          onSaveNewCardChange={paymentActions.onSaveNewCardChange}
        />
      )}

      {/* Save new card checkbox */}
      {effectivePrice > 0 && payment.savedCards.length === 0 && (
        <label className="flex items-center gap-2 px-1">
          <input
            type="checkbox"
            checked={payment.saveNewCard}
            onChange={(e) => paymentActions.onSaveNewCardChange(e.target.checked)}
            className="h-4 w-4 rounded border-muted-foreground/30"
          />
          <span className="text-xs text-muted-foreground">
            Сохранить карту для быстрой оплаты
          </span>
        </label>
      )}

      {/* Payment mode */}
      {effectivePrice > 0 && payment.showModeSelector && (
        <PaymentModeSelector
          value={payment.paymentMode}
          onChange={paymentActions.onPaymentModeChange}
          servicePrice={effectivePrice}
        />
      )}

      {/* Promo code */}
      {effectivePrice > 0 && payment.paymentMode === 'FULL_CARD' && (
        <PromoCodeInput
          serviceId={serviceId}
          masterId={masterId}
          paymentMode={payment.paymentMode}
          onApply={paymentActions.onPromoApply}
          onClear={paymentActions.onPromoClear}
        />
      )}

      {effectivePrice > 0 && payment.paymentMode !== 'FULL_CARD' && payment.showModeSelector && (
        <p data-testid="promo-deposit-hint" className="text-xs text-muted-foreground text-center">
          Промокод не действует при оплате наличными
        </p>
      )}

      {/* Gift card */}
      {effectivePrice > 0 && !payment.selectedPackageId && (
        <GiftCardInput
          applied={payment.giftCardState.code}
          deduction={payment.giftCardState.deduction}
          onApply={paymentActions.onGiftCardApply}
          onClear={paymentActions.onGiftCardClear}
          disabled={isSubmitting}
        />
      )}

      {/* Package */}
      {effectivePrice > 0 && !payment.giftCardState.code && (
        <PackageSelector
          masterId={masterId}
          serviceId={serviceId}
          selectedPackageId={payment.selectedPackageId}
          onSelect={(id) => paymentActions.onPackageSelect(id)}
          onClear={() => paymentActions.onPackageSelect(null)}
        />
      )}

      {/* Payment breakdown */}
      {effectivePrice > 0 && (
        <p data-testid="payment-breakdown" className="text-sm font-medium text-center">
          {payment.breakdownLabel}
        </p>
      )}

      {/* Client request */}
      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">
          Пожелания <span className="text-muted-foreground/60">(необязательно)</span>
        </label>
        <Textarea
          data-testid="booking-client-request"
          value={clientRequest}
          onChange={(e) => onClientRequestChange(e.target.value)}
          placeholder="Расскажите о ваших пожеланиях"
          rows={2}
          maxLength={500}
          className="rounded-xl resize-none text-sm"
          disabled={isSubmitting}
        />
      </div>

      {/* Cancellation policy */}
      <p className="text-xs text-muted-foreground text-center">
        {viewModel.cancellationWindowHours === 0
          ? 'Бесплатная отмена в любое время'
          : `Бесплатная отмена за ${viewModel.cancellationWindowHours}ч до записи`}
      </p>

      {/* Confirm button */}
      <Button
        data-testid="booking-confirm-btn"
        className="w-full rounded-2xl h-12 font-semibold"
        onClick={onConfirm}
        disabled={isSubmitting || isRedirecting}
      >
        {isRedirecting
          ? 'Перенаправляем...'
          : isSubmitting
            ? 'Записываем...'
            : 'Подтвердить запись'}
      </Button>
    </div>
  )
}
