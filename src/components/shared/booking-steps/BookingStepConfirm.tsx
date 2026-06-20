'use client'

import { useState } from 'react'
import { Info } from 'lucide-react'
import { CardSelector } from '@/components/shared/CardSelector'
import { PromoCodeInput } from '@/features/bookings/PromoCodeInput'
import { GiftCardInput } from '@/components/shared/booking-steps/GiftCardInput'
import { PackageSelector } from '@/components/shared/booking-steps/PackageSelector'
import { getPaymentBreakdown } from '@/features/bookings/paymentBreakdown'
import { ShieldCheck, Calendar, Clock, CreditCard, Banknote, Sparkles, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { isPaymentsEnabled } from '@/lib/payments-enabled'
import { showPaymentProcessingUi } from '@/lib/payment-visibility'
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
  const [showExtras, setShowExtras] = useState(false)
  // ЗоЗПП ст.10 + 152-ФЗ ст.6 explicit consent on third-party PD transfer:
  // master receives the client's name + phone + service to provide it. This
  // is a separate consent from the registration PD-consent because the
  // recipient (master) is a different processor.
  const [transferConsent, setTransferConsent] = useState(false)
  const promoAmount = payment.promoState.discount ?? 0
  const giftDeduction = payment.giftCardState.deduction ?? 0
  const priceAfterDiscounts = Math.max(0,
    (payment.paymentMode === 'FULL_CARD' && promoAmount > 0
      ? effectivePrice - promoAmount
      : effectivePrice) - giftDeduction,
  )
  const breakdown = getPaymentBreakdown(priceAfterDiscounts, payment.paymentMode)

  return (
    <div key="confirm" className={cn('space-y-3.5', className)}>

      {/* ═══ RECEIPT CARD ═══ */}
      <div className="rounded-2xl border border-border-rest bg-white px-4 py-4">
        <h3 className="font-display text-[16px] font-semibold text-foreground">
          {viewModel.variantName
            ? `${viewModel.serviceTitle} — ${viewModel.variantName}`
            : viewModel.serviceTitle}
        </h3>
        <p className="mt-0.5 text-[12px] text-text-muted">{viewModel.masterName}</p>

        {viewModel.additionalServices && viewModel.additionalServices.length > 0 && (
          <ul className="mt-2 space-y-1" data-testid="confirm-additional-services">
            {viewModel.additionalServices.map((s) => (
              <li key={s.id} className="flex items-center justify-between text-[13px] text-text-deep">
                <span>+ {s.title}</span>
                {s.price > 0 && <span className="text-text-muted">{s.price.toLocaleString('ru-RU')} ₽</span>}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <div className="flex items-center gap-1.5 rounded-lg bg-surface-tinted px-2.5 py-1.5">
            <Calendar size={13} className="text-primary" />
            <span className="text-[12px] font-medium text-text-deep">{viewModel.slotDate}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg bg-surface-tinted px-2.5 py-1.5">
            <Clock size={13} className="text-primary" />
            <span className="text-[12px] font-medium text-text-deep">{viewModel.slotTime}</span>
          </div>
        </div>

        {viewModel.price > 0 && (
          <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-border-rest pt-3">
            <span className="text-[12px] text-text-muted">Итого</span>
            <span className="font-display text-[20px] font-bold text-foreground">
              {viewModel.price.toLocaleString('ru-RU')} ₽
            </span>
          </div>
        )}
      </div>

      {/* ═══ PAYMENT / OFFLINE SETTLEMENT ═══ */}
      {!showPaymentProcessingUi() && effectivePrice > 0 && (
        <div
          role="note"
          data-testid="pay-at-visit-info"
          className="rounded-2xl border border-border-rest bg-surface-tinted px-4 py-3 text-[13px] text-text-deep"
        >
          Оплата при визите
        </div>
      )}

      {showPaymentProcessingUi() && effectivePrice > 0 && (
        <div className="space-y-2.5">
          <p className="text-[12px] font-medium text-text-deep">Способ оплаты</p>

          {(() => {
            const promoDiscount = payment.promoState.discount ?? 0
            const fullCard = getPaymentBreakdown(effectivePrice, 'FULL_CARD')
            const fullCardWithPromo = promoDiscount > 0 ? getPaymentBreakdown(effectivePrice - promoDiscount, 'FULL_CARD') : null
            const depositCash = getPaymentBreakdown(effectivePrice, 'DEPOSIT_PLUS_CASH')
            return (
              <div className="space-y-1.5">
                <button
                  type="button"
                  data-testid="payment-mode-full-card"
                  onClick={() => paymentActions.onPaymentModeChange('FULL_CARD')}
                  className={cn(
                    'relative w-full text-left rounded-xl border px-3.5 py-3 transition-all',
                    payment.paymentMode === 'FULL_CARD'
                      ? 'border-primary bg-primary/5'
                      : 'border-border-rest bg-white hover:border-border-interactive',
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <div className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-full',
                      payment.paymentMode === 'FULL_CARD' ? 'bg-primary/10' : 'bg-surface-tinted',
                    )}>
                      <CreditCard size={14} className={payment.paymentMode === 'FULL_CARD' ? 'text-primary' : 'text-text-muted'} />
                    </div>
                    <div className="flex-1">
                      <p className="text-[13px] font-medium text-foreground">Оплата картой</p>
                      <p className="text-[11px] text-text-muted">
                        {promoDiscount > 0 ? 'Со скидкой по промокоду' : 'Списание после визита'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {fullCardWithPromo && (
                        <span className="text-[12px] text-text-placeholder line-through">
                          {fullCard.total.toLocaleString('ru-RU')}
                        </span>
                      )}
                      <span className={cn(
                        'font-display text-[14px] font-bold',
                        fullCardWithPromo ? 'text-state-success' : 'text-foreground',
                      )}>
                        {(fullCardWithPromo ?? fullCard).total.toLocaleString('ru-RU')} ₽
                      </span>
                    </div>
                  </div>
                  {payment.paymentMode === 'FULL_CARD' && (
                    <span className="absolute -top-1.5 right-3 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-white leading-none">
                      Рекомендуем
                    </span>
                  )}
                </button>

                <button
                  aria-label="Предоплата + наличные"
                  type="button"
                  data-testid="payment-mode-deposit-cash"
                  onClick={() => paymentActions.onPaymentModeChange('DEPOSIT_PLUS_CASH')}
                  className={cn(
                    'w-full text-left rounded-xl border px-3.5 py-3 transition-all',
                    payment.paymentMode === 'DEPOSIT_PLUS_CASH'
                      ? 'border-primary bg-primary/5'
                      : 'border-border-rest bg-white hover:border-border-interactive',
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <div className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-full',
                      payment.paymentMode === 'DEPOSIT_PLUS_CASH' ? 'bg-primary/10' : 'bg-surface-tinted',
                    )}>
                      <Banknote size={14} className={payment.paymentMode === 'DEPOSIT_PLUS_CASH' ? 'text-primary' : 'text-text-muted'} />
                    </div>
                    <div className="flex-1">
                      <p className="text-[13px] font-medium text-foreground">Предоплата + наличные</p>
                      <p className="text-[11px] text-text-muted">
                        {depositCash.cardNow.toLocaleString('ru-RU')} ₽ + {depositCash.cashToMaster.toLocaleString('ru-RU')} ₽ мастеру
                      </p>
                    </div>
                    <span className="font-display text-[14px] font-bold text-foreground">{depositCash.total.toLocaleString('ru-RU')} ₽</span>
                  </div>
                </button>
              </div>
            )
          })()}

          {payment.savedCards.length > 0 && (
            <CardSelector
              cards={payment.savedCards}
              selectedCardId={payment.selectedCardId}
              onSelectCard={paymentActions.onCardSelect}
              saveNewCard={payment.saveNewCard}
              onSaveNewCardChange={paymentActions.onSaveNewCardChange}
            />
          )}

          {payment.savedCards.length === 0 && (
            <>
              {/* eslint-disable-next-line jsx-a11y/label-has-for */}
              <label className="flex items-center gap-2 rounded-xl border border-border-rest bg-white px-3.5 py-2.5 cursor-pointer transition-colors hover:bg-surface-tinted">
                <input
                  aria-label="Сохранить карту для быстрой оплаты"
                  type="checkbox"
                  checked={payment.saveNewCard}
                  onChange={(e) => paymentActions.onSaveNewCardChange(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-border-interactive accent-primary"
                />
                <span className="text-[12px] text-text-deep">Сохранить карту для быстрой оплаты</span>
              </label>
            </>
          )}
          {payment.paymentMode === 'FULL_CARD' && (
            <PromoCodeInput
              serviceId={serviceId}
              masterId={masterId}
              paymentMode={payment.paymentMode}
              onApply={paymentActions.onPromoApply}
              onClear={paymentActions.onPromoClear}
            />
          )}

          {payment.paymentMode === 'DEPOSIT_PLUS_CASH' && (
            <p data-testid="promo-deposit-hint" className="text-center text-[11px] text-text-placeholder">
              Промокод доступен при полной оплате картой
            </p>
          )}

          <button
            onClick={() => setShowExtras(prev => !prev)}
            className="flex w-full items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] text-text-muted transition-colors hover:text-text-secondary"
          >
            <Sparkles size={11} />
            Сертификат или пакет
            <ChevronDown size={12} className={cn('transition-transform', showExtras && 'rotate-180')} />
          </button>

          {showExtras && (
            <div className="space-y-2.5 animate-in fade-in-0 slide-in-from-top-2 duration-200">
              {!payment.selectedPackageId && (
                <GiftCardInput
                  applied={payment.giftCardState.code}
                  deduction={payment.giftCardState.deduction}
                  onApply={paymentActions.onGiftCardApply}
                  onClear={paymentActions.onGiftCardClear}
                  disabled={isSubmitting}
                />
              )}
              {!payment.giftCardState.code && (
                <PackageSelector
                  masterId={masterId}
                  serviceId={serviceId}
                  selectedPackageId={payment.selectedPackageId}
                  onSelect={(id) => paymentActions.onPackageSelect(id)}
                  onClear={() => paymentActions.onPackageSelect(null)}
                />
              )}
            </div>
          )}

          <p data-testid="payment-breakdown" className="text-center text-[12px] font-medium text-text-deep">
            {payment.breakdownLabel}
          </p>
        </div>
      )}

      {/* ═══ CLIENT REQUEST ═══ */}
      <input
        data-testid="booking-client-request"
        aria-label="Пожелания к записи"
        type="text"
        value={clientRequest}
        onChange={(e) => onClientRequestChange(e.target.value)}
        placeholder="Пожелания (необязательно)"
        maxLength={500}
        disabled={isSubmitting}
        className="w-full rounded-xl border border-border-rest bg-white px-3.5 py-2.5 text-[13px] text-foreground placeholder:text-text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/20 disabled:opacity-50"
      />

      {/* ═══ POLICY ═══ */}
      <div className="flex items-center gap-2 px-1 text-[11px] text-text-muted">
        <ShieldCheck size={13} className="shrink-0 text-primary" />
        {viewModel.cancellationWindowHours === 0
          ? 'Бесплатная отмена в любое время'
          : `Бесплатная отмена за ${viewModel.cancellationWindowHours} ч до записи`}
      </div>

      {/* ═══ ЗоЗПП ст.10 — pre-confirmation disclosure ═══
          Renders real master tax status + masked ИНН if declared via the
          /master/signup wizard (V41). Falls back to neutral phrasing when
          NOT_SET / undefined — older masters who haven't completed wizard.
       */}
      <div
        data-testid="booking-disclosure"
        className="rounded-2xl border border-border-rest bg-surface-tinted px-4 py-3 text-[11px] leading-relaxed text-text-deep"
      >
        <p className="flex items-start gap-1.5">
          <Info size={12} className="mt-0.5 shrink-0 text-primary" />
          <span>
            Услугу оказывает{' '}
            <strong className="font-semibold">{viewModel.masterName}</strong>
            {viewModel.masterTaxStatus && viewModel.masterTaxStatus !== 'NOT_SET' ? (
              <>
                {' '}
                (
                {viewModel.masterTaxStatus === 'NPD' && 'самозанятый'}
                {viewModel.masterTaxStatus === 'IP' && 'индивидуальный предприниматель'}
                {viewModel.masterTaxStatus === 'OOO' && 'юридическое лицо'}
                {viewModel.masterInnMasked && (
                  <>, ИНН {viewModel.masterInnMasked}</>
                )}
                {viewModel.masterInnVerified === false && (
                  <span className="text-text-muted"> · ИНН не подтверждён</span>
                )}
                ).
              </>
            ) : (
              <> (физ.лицо / ИП / самозанятый — статус указан в профиле мастера).</>
            )}
            {' '}Условия отмены и возврата —{' '}
            <a
              href="/legal/refunds"
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              в политике возврата
            </a>
            . Платформа Qleex выступает информационным посредником (289-ФЗ).
          </span>
        </p>
      </div>

      {/* ═══ 152-ФЗ ст.6 — explicit third-party PD transfer consent ═══ */}
      <label
        htmlFor="booking-transfer-consent"
        className="flex items-start gap-2.5 rounded-xl border border-border-rest bg-white px-3.5 py-3 cursor-pointer hover:border-border-focus"
      >
        {/* eslint-disable-next-line jsx-a11y/control-has-associated-label */}
        <input
          id="booking-transfer-consent"
          data-testid="booking-transfer-consent"
          type="checkbox"
          checked={transferConsent}
          onChange={(e) => setTransferConsent(e.target.checked)}
          className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-border-interactive text-primary focus:ring-2 focus:ring-border-focus"
        />
        <span className="text-[11px] leading-relaxed text-text-deep">
          Согласен передать имя и контактный телефон мастеру для оказания услуги
          (152-ФЗ ст.6 — обработка ПДн в целях исполнения договора).
        </span>
      </label>

      {/* ═══ CONFIRM BUTTON ═══ */}
      <button
        data-testid="booking-confirm-btn"
        onClick={onConfirm}
        disabled={isSubmitting || isRedirecting || !transferConsent}
        className={cn(
          'w-full rounded-full py-3.5 text-[15px] font-bold text-white transition-all duration-300',
          'bg-primary shadow-[0_4px_16px_rgba(var(--raw-violet-rgb),0.25)]',
          'hover:scale-[1.02] hover:shadow-[0_6px_20px_rgba(var(--raw-violet-rgb),0.35)]',
          'active:scale-[0.98]',
          'disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none',
        )}
      >
        {isRedirecting
          ? 'Перенаправляем...'
          : isSubmitting
            ? 'Записываем...'
            : !isPaymentsEnabled() || effectivePrice <= 0
              ? 'Подтвердить запись'
              : payment.paymentMode === 'FULL_CARD'
                ? `Оплатить ${breakdown.total.toLocaleString('ru-RU')} ₽`
                : `Предоплата ${breakdown.cardNow.toLocaleString('ru-RU')} ₽`}
      </button>
    </div>
  )
}
