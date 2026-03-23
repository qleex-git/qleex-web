'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { useMotion } from '@/components/shared/MotionProvider'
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
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { useMasterSlots } from '@/hooks/useMasters'
import { useCreateBooking } from '@/hooks/useBookings'
import { usePayment } from '@/hooks/usePayment'
import { useCards } from '@/hooks/useCards'
import { CardSelector } from '@/components/shared/CardSelector'
import { getDeviceId } from '@/lib/device-id'
import { canSelectPaymentMode, getDefaultPaymentMode } from '@/lib/features'
import { getPaymentBreakdown, getPaymentBreakdownLabel } from '@/features/bookings/paymentBreakdown'
import { PaymentModeSelector } from '@/features/bookings/PaymentModeSelector'
import { PromoCodeInput } from '@/features/bookings/PromoCodeInput'
import { useAuthStore } from '@/stores/auth'
import type { PaymentMode } from '@/types/api'
import { stepEnter } from '@/lib/motion'
import { hapticSuccess } from '@/lib/haptics'
import { FavoritePrompt } from '@/components/shared/FavoritePrompt'
import { useBookingIntent } from '@/hooks/useBookingIntent'
import { VariantSelector } from '@/components/shared/VariantSelector'
import type { MasterProfile, MasterService, ServiceVariant } from '@/types/api'
import { giftCardsApi, packagesApi } from '@/lib/api'
import type { ClientPackage } from '@/types/api'
import { ChevronLeft, Clock, CheckCircle2, Gift, Package } from 'lucide-react'
import { cn } from '@/lib/utils'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'
import type { RefObject } from 'react'

type Step = 'service' | 'variant' | 'date' | 'slot' | 'confirm' | 'done'

function today() {
  return new Date().toISOString().split('T')[0]
}

export function BookingSheet({
  master,
  open,
  onOpenChange,
  triggerRef,
  initialServiceId,
}: {
  master: MasterProfile
  open: boolean
  onOpenChange: (v: boolean) => void
  triggerRef?: RefObject<HTMLElement | null>
  initialServiceId?: string
}) {
  const router = useRouter()
  const { motionOK } = useMotion()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const [step, setStep] = useState<Step>('service')
  const [service, setService] = useState<MasterService | null>(null)
  const [selectedVariant, setSelectedVariant] = useState<ServiceVariant | null>(null)
  const [date, setDate] = useState(today())
  const [slot, setSlot] = useState<{ startsAt: string; endsAt: string } | null>(null)
  const [showCloseAlert, setShowCloseAlert] = useState(false)
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)
  const [saveNewCard, setSaveNewCard] = useState(false)
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(getDefaultPaymentMode())
  const [promoCode, setPromoCode] = useState<string | null>(null)
  const [promoDiscount, setPromoDiscount] = useState(0)
  const [giftCardCode, setGiftCardCode] = useState<string | null>(null)
  const [giftCardDeduction, setGiftCardDeduction] = useState(0)
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null)
  const [clientRequest, setClientRequest] = useState('')
  const showModeSelector = canSelectPaymentMode()
  const contentRef = useRef<HTMLDivElement>(null)

  const { data: slots, isLoading: slotsLoading } = useMasterSlots(
    master.id,
    date,
    service?.id ?? '',
    selectedVariant?.id,
  )
  const createBooking = useCreateBooking()
  const { state: payState, redirectToPayment } = usePayment()
  const { data: savedCards = [] } = useCards()

  const { trackIntent, dismissIntent, clearRef } = useBookingIntent()

  const activeServices = master.services.filter((s) => s.active)

  // One-shot rebook prefill: when sheet opens with initialServiceId, auto-select service + jump to date
  const [prefillApplied, setPrefillApplied] = useState(false)
  const serviceUnavailable = !!(initialServiceId && prefillApplied && !activeServices.some((s) => s.id === initialServiceId))

  useEffect(() => {
    if (!open || prefillApplied || !initialServiceId) return
    setPrefillApplied(true)
    const matched = activeServices.find((s) => s.id === initialServiceId)
    if (matched && isAuthenticated) {
      setService(matched)
      setStep(matched.variants && matched.variants.length > 0 ? 'variant' : 'date')
      track('rebook_service_prefilled', { serviceId: initialServiceId, masterId: master.id })
    } else if (!matched) {
      track('rebook_service_unavailable', { serviceId: initialServiceId, masterId: master.id })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Scroll to top on step change
  useEffect(() => { contentRef.current?.scrollTo({ top: 0 }) }, [step])

  // Haptic on done
  useEffect(() => { if (step === 'done') hapticSuccess() }, [step])

  // Track booking intent when user reaches confirm step
  useEffect(() => {
    if (step === 'confirm' && service && slot) {
      trackIntent({
        masterId: master.id,
        serviceId: service.id,
        variantId: selectedVariant?.id,
        desiredStart: slot.startsAt,
      })
    }
  }, [step, service, slot, selectedVariant, master.id, trackIntent])

  function reset() {
    setStep('service')
    setService(null)
    setSelectedVariant(null)
    setDate(today())
    setSlot(null)
    setSelectedCardId(null)
    setSaveNewCard(false)
    setPaymentMode(getDefaultPaymentMode())
    setPromoCode(null)
    setPromoDiscount(0)
    setGiftCardCode(null)
    setGiftCardDeduction(0)
    setSelectedPackageId(null)
    setClientRequest('')
    setPrefillApplied(false)
  }

  function handleOpenChange(v: boolean) {
    if (!v) {
      // If user has progressed past service selection, confirm close
      if (step !== 'service' && step !== 'done') {
        setShowCloseAlert(true)
        track('close_confirmation_shown', { step })
        return
      }
      if (step !== 'done') {
        dismissIntent()
        track('booking_abandoned', { step, masterId: master.id })
      }
      reset()
    }
    onOpenChange(v)
  }

  function confirmClose() {
    dismissIntent()
    track('booking_abandoned', { step, masterId: master.id })
    reset()
    setShowCloseAlert(false)
    onOpenChange(false)
  }

  async function handleConfirm() {
    if (!service || !slot) return
    track('booking_confirmed', { masterId: master.id, serviceId: service.id })
    try {
      // Track payment_started before any redirect
      track('payment_started', { masterId: master.id, serviceId: service.id, amount: effectivePrice, paymentMode })
      // paymentMode sent only when selector is visible (feature-flagged)
      // Otherwise backend defaults to DEPOSIT_PLUS_CASH
      const result = await createBooking.mutateAsync({
        masterId: master.id,
        serviceId: service.id,
        startsAt: slot.startsAt,
        ...(showModeSelector ? { paymentMode } : {}),
        ...(promoCode ? { promoCode } : {}),
        ...(clientRequest.trim() ? { clientRequest: clientRequest.trim() } : {}),
        ...(selectedCardId ? { savedPaymentMethodId: selectedCardId, deviceId: getDeviceId() } : {}),
        ...(!selectedCardId && saveNewCard ? { savePaymentMethod: true, deviceId: getDeviceId() } : {}),
        ...(selectedVariant ? { variantId: selectedVariant.id } : {}),
        ...(giftCardCode ? { giftCardCode } : {}),
        ...(selectedPackageId ? { clientPackageId: selectedPackageId } : {}),
      })
      track('booking_success', { masterId: master.id, serviceId: service.id })
      clearRef()
      const booking = result.data?.data
      if (booking?.autopayCompleted) {
        // Autopay succeeded server-side — no redirect needed
        setStep('done')
      } else if (booking?.depositConfirmationUrl) {
        const redirected = redirectToPayment(booking)
        if (!redirected) {
          toast.error('Ошибка платёжного шлюза. Обратитесь в поддержку.')
          setStep('done')
        }
      } else {
        setStep('done')
      }
    } catch {
      // error already handled in hook's onError (toast)
    }
  }

  function formatTime(iso: string) {
    return new Date(iso).toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: master.timezone,
    })
  }

  const effectivePrice = selectedVariant ? selectedVariant.price : (service?.price ?? 0)

  const titles: Record<Step, string> = {
    service: 'Выберите услугу',
    variant: 'Выберите вариант',
    date: 'Выберите дату',
    slot: 'Выберите время',
    confirm: 'Подтверждение',
    done: 'Запись создана!',
  }

  const stepMotion = stepEnter(motionOK)

  return (
    <>
      <ResponsiveSheet
        open={open}
        onOpenChange={handleOpenChange}
        title={titles[step]}
        context="booking"
        triggerRef={triggerRef}
      >
        <div ref={contentRef}>
          {step !== 'done' && step !== 'service' && (
            <div className="pb-2">
              <button
                onClick={() => {
                  if (step === 'variant') setStep('service')
                  else if (step === 'date') setStep(service?.variants && service.variants.length > 0 ? 'variant' : 'service')
                  else if (step === 'slot') setStep('date')
                  else if (step === 'confirm') setStep('slot')
                }}
                aria-label="Назад"
                className="flex size-11 items-center justify-center rounded-lg hover:bg-muted transition-colors"
              >
                <ChevronLeft size={18} />
              </button>
            </div>
          )}

          {/* Step 1: Service */}
          {step === 'service' && (
            <div key="service" className={cn('space-y-2', stepMotion.className)}>
              {serviceUnavailable && (
                <p data-testid="rebook-unavailable" className="text-sm text-amber-600 bg-amber-50 dark:bg-amber-950/30 rounded-xl px-3 py-2 mb-2">
                  Услуга больше недоступна. Выберите другую.
                </p>
              )}
              {activeServices.map((s) => (
                <button
                  key={s.id}
                  data-testid={`booking-service-${s.id}`}
                  onClick={() => {
                    setService(s)
                    setSelectedVariant(null)
                    track('service_selected', { serviceId: s.id, serviceTitle: s.title, masterId: master.id })
                    if (!isAuthenticated) {
                      handleOpenChange(false)
                      router.push('/auth')
                      return
                    }
                    track('booking_started', { masterId: master.id })
                    setStep(s.variants && s.variants.length > 0 ? 'variant' : 'date')
                  }}
                  className={cn(
                    'w-full text-left rounded-2xl border p-4 transition-all',
                    service?.id === s.id
                      ? 'border-primary bg-primary/5'
                      : 'hover:border-primary/40 hover:bg-muted/50'
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{s.title}</p>
                    </div>
                    <div className="text-right shrink-0">
                      {s.variants && s.variants.length > 0 ? (
                        <p className="text-sm font-semibold text-primary">от {Math.min(...s.variants.map(v => v.price))} &#8381;</p>
                      ) : s.price > 0 ? (
                        <p className="text-sm font-semibold text-primary">{s.price} &#8381;</p>
                      ) : null}
                      <p className="text-xs text-muted-foreground flex items-center gap-1 justify-end mt-0.5">
                        <Clock size={11} />
                        {s.durationMinutes} мин
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Step 1.5: Variant (only if service has variants) */}
          {step === 'variant' && service?.variants && service.variants.length > 0 && (
            <div key="variant" className={cn('space-y-4', stepMotion.className)}>
              <VariantSelector
                variants={service.variants}
                selected={selectedVariant}
                onSelect={(v) => {
                  setSelectedVariant(v)
                  track('variant_selected', { variantId: v.id, variantName: v.name, serviceId: service.id, masterId: master.id })
                  setStep('date')
                }}
              />
            </div>
          )}

          {/* Step 2: Date */}
          {step === 'date' && (
            <div key="date" className={cn('space-y-4', stepMotion.className)}>
              <input
                data-testid="booking-date-input"
                type="date"
                value={date}
                min={today()}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <Button
                data-testid="booking-date-next-btn"
                className="w-full rounded-2xl h-12 font-semibold"
                onClick={() => { track('date_selected', { date, masterId: master.id }); setStep('slot') }}
                disabled={!date}
              >
                Выбрать время
              </Button>
            </div>
          )}

          {/* Step 3: Slot */}
          {step === 'slot' && (
            <div key="slot" className={cn('space-y-3', stepMotion.className)}>
              {slotsLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <Skeleton key={i} className="h-11 rounded-xl" />
                  ))}
                </div>
              ) : !slots || slots.length === 0 ? (
                <div data-testid="booking-no-slots" className="text-center py-8">
                  <p className="text-muted-foreground">Нет свободных слотов на этот день</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-2"
                    onClick={() => setStep('date')}
                  >
                    Выбрать другую дату
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {slots.map((s) => (
                    <button
                      key={s.startsAt}
                      data-testid="booking-slot-btn"
                      onClick={() => { setSlot(s); track('slot_selected', { startsAt: s.startsAt, masterId: master.id }); setStep('confirm') }}
                      className={cn(
                        'rounded-xl border min-h-11 py-2.5 text-sm font-medium transition-all whitespace-nowrap',
                        slot?.startsAt === s.startsAt
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'hover:border-primary/60 hover:bg-muted/50'
                      )}
                    >
                      {formatTime(s.startsAt)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 4: Confirm */}
          {step === 'confirm' && service && slot && (
            <div key="confirm" className={cn('space-y-4', stepMotion.className)}>
              <div className="rounded-2xl border bg-muted/30 p-4 space-y-3">
                <Row label="Мастер" value={master.displayName} />
                <Row label="Услуга" value={selectedVariant ? `${service.title} — ${selectedVariant.name}` : service.title} />
                <Row
                  label="Дата"
                  value={new Date(slot.startsAt).toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'long',
                    weekday: 'long',
                    timeZone: master.timezone,
                  })}
                />
                <Row
                  label="Время"
                  value={`${formatTime(slot.startsAt)} – ${formatTime(slot.endsAt)}`}
                />
                {(selectedVariant ? selectedVariant.price : service.price) > 0 && (
                  <Row label="Стоимость" value={`${selectedVariant ? selectedVariant.price : service.price} ₽`} />
                )}
              </div>

              {effectivePrice > 0 && savedCards.length > 0 && (
                <CardSelector
                  cards={savedCards}
                  selectedCardId={selectedCardId}
                  onSelectCard={setSelectedCardId}
                  saveNewCard={saveNewCard}
                  onSaveNewCardChange={setSaveNewCard}
                />
              )}

              {effectivePrice > 0 && savedCards.length === 0 && (
                <label className="flex items-center gap-2 px-1">
                  <input
                    type="checkbox"
                    checked={saveNewCard}
                    onChange={(e) => setSaveNewCard(e.target.checked)}
                    className="h-4 w-4 rounded border-muted-foreground/30"
                  />
                  <span className="text-xs text-muted-foreground">
                    Сохранить карту для быстрой оплаты
                  </span>
                </label>
              )}

              {effectivePrice > 0 && showModeSelector && (
                <PaymentModeSelector
                  value={paymentMode}
                  onChange={(mode) => {
                    setPaymentMode(mode)
                    track('payment_method_selected', { method: mode, masterId: master.id, serviceId: service.id })
                    if (mode !== 'FULL_CARD') {
                      setPromoCode(null)
                      setPromoDiscount(0)
                    }
                  }}
                  servicePrice={effectivePrice}
                />
              )}

              {effectivePrice > 0 && paymentMode === 'FULL_CARD' && (
                <PromoCodeInput
                  serviceId={service.id}
                  masterId={master.id}
                  paymentMode={paymentMode}
                  onApply={(code, discount) => {
                    setPromoCode(code)
                    setPromoDiscount(discount)
                  }}
                  onClear={() => {
                    setPromoCode(null)
                    setPromoDiscount(0)
                  }}
                />
              )}

              {effectivePrice > 0 && paymentMode !== 'FULL_CARD' && showModeSelector && (
                <p data-testid="promo-deposit-hint" className="text-xs text-muted-foreground text-center">
                  Промокод не действует при оплате наличными
                </p>
              )}

              {/* Gift Card / Package — mutually exclusive */}
              {effectivePrice > 0 && !selectedPackageId && (
                <GiftCardInput
                  applied={giftCardCode}
                  deduction={giftCardDeduction}
                  onApply={(code, deduction) => {
                    setGiftCardCode(code)
                    setGiftCardDeduction(deduction)
                  }}
                  onClear={() => {
                    setGiftCardCode(null)
                    setGiftCardDeduction(0)
                  }}
                  disabled={createBooking.isPending}
                />
              )}

              {effectivePrice > 0 && !giftCardCode && (
                <PackageSelector
                  masterId={master.id}
                  serviceId={service.id}
                  selectedPackageId={selectedPackageId}
                  onSelect={(id) => setSelectedPackageId(id)}
                  onClear={() => setSelectedPackageId(null)}
                />
              )}

              {effectivePrice > 0 && (
                <p data-testid="payment-breakdown" className="text-sm font-medium text-center">
                  {getPaymentBreakdownLabel(
                    getPaymentBreakdown(effectivePrice, showModeSelector ? paymentMode : null),
                    promoDiscount > 0 ? promoDiscount : undefined,
                  )}
                </p>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Пожелания <span className="text-muted-foreground/60">(необязательно)</span></label>
                <Textarea
                  data-testid="booking-client-request"
                  value={clientRequest}
                  onChange={(e) => setClientRequest(e.target.value)}
                  placeholder="Расскажите о ваших пожеланиях"
                  rows={2}
                  maxLength={500}
                  className="rounded-xl resize-none text-sm"
                  disabled={createBooking.isPending}
                />
              </div>

              <p className="text-xs text-muted-foreground text-center">
                {master.cancellationWindowHours === 0
                  ? 'Бесплатная отмена в любое время'
                  : `Бесплатная отмена за ${master.cancellationWindowHours}ч до записи`}
              </p>

              <Button
                data-testid="booking-confirm-btn"
                className="w-full rounded-2xl h-12 font-semibold"
                onClick={handleConfirm}
                disabled={createBooking.isPending || payState === 'redirecting'}
              >
                {payState === 'redirecting'
                  ? 'Перенаправляем...'
                  : createBooking.isPending
                    ? 'Записываем...'
                    : 'Подтвердить запись'}
              </Button>
            </div>
          )}

          {/* Step 5: Done */}
          {step === 'done' && (
            <div key="done" data-testid="booking-done" className={cn('flex flex-col items-center py-8 gap-4', stepMotion.className)}>
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                <CheckCircle2 size={32} className="text-primary" />
              </div>
              <div className="text-center">
                <p className="text-lg font-bold">Запись создана!</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Мастер получит уведомление и подтвердит запись
                </p>
              </div>
              <FavoritePrompt masterId={master.id} />
              <div className="flex gap-2 w-full">
                <Button
                  variant="outline"
                  className="flex-1 rounded-2xl"
                  onClick={() => { reset(); onOpenChange(false) }}
                >
                  Закрыть
                </Button>
                <Button
                  data-testid="booking-done-bookings-btn"
                  className="flex-1 rounded-2xl"
                  onClick={() => { reset(); onOpenChange(false); router.push('/bookings') }}
                >
                  Мои записи
                </Button>
              </div>
            </div>
          )}
        </div>
      </ResponsiveSheet>

      <AlertDialog open={showCloseAlert} onOpenChange={setShowCloseAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Закрыть запись?</AlertDialogTitle>
            <AlertDialogDescription>Выбранные данные будут сброшены.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => track('close_confirmation_stayed', { step })}>
              Остаться
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmClose}>
              Закрыть
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between text-sm">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="font-medium text-right max-w-[70%] break-words">{value}</span>
    </div>
  )
}

function GiftCardInput({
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
      if (result.isRedeemed === false) {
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
      <div data-testid="gift-card-applied" className="rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 space-y-1">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <Gift size={14} className="text-primary" />
            Сертификат применён
          </span>
          <button
            onClick={onClear}
            className="text-xs text-muted-foreground hover:text-foreground"
            disabled={disabled}
          >
            Убрать
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Будет списано до {deduction} &#8381; с баланса сертификата
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Gift size={12} />
        Сертификат
      </label>
      <div className="flex gap-2">
        <Input
          data-testid="gift-card-input"
          value={code}
          onChange={(e) => { setCode(e.target.value); setError(null) }}
          placeholder="Код сертификата"
          className="rounded-xl text-sm h-9"
          disabled={disabled || checking}
        />
        <Button
          data-testid="gift-card-apply-btn"
          variant="outline"
          size="sm"
          className="rounded-xl h-9 shrink-0"
          onClick={handleCheck}
          disabled={!code.trim() || checking || disabled}
        >
          {checking ? '...' : 'Применить'}
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

function PackageSelector({
  masterId,
  serviceId,
  selectedPackageId,
  onSelect,
  onClear,
}: {
  masterId: string
  serviceId: string
  selectedPackageId: string | null
  onSelect: (id: string) => void
  onClear: () => void
}) {
  const [packages, setPackages] = useState<ClientPackage[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    packagesApi.myPackages().then((res) => {
      if (cancelled) return
      const eligible = (res.data?.data ?? []).filter(
        (p) => p.status === 'ACTIVE' && p.sessionsRemaining > 0,
      )
      setPackages(eligible)
      setLoaded(true)
    }).catch(() => {
      if (!cancelled) setLoaded(true)
    })
    return () => { cancelled = true }
  }, [masterId, serviceId])

  if (!loaded || packages.length === 0) return null

  if (selectedPackageId) {
    const pkg = packages.find((p) => p.id === selectedPackageId)
    if (!pkg) return null
    return (
      <div data-testid="package-applied" className="rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 space-y-1">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <Package size={14} className="text-primary" />
            {pkg.packageName}
          </span>
          <button
            onClick={onClear}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Убрать
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Осталось {pkg.sessionsRemaining} из {pkg.sessionsTotal} сеансов
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Package size={12} />
        Мои пакеты
      </label>
      <div className="flex flex-wrap gap-1.5">
        {packages.map((p) => (
          <button
            key={p.id}
            data-testid={`package-chip-${p.id}`}
            onClick={() => {
              onSelect(p.id)
              track('package_selected', { packageId: p.id, packageName: p.packageName })
            }}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-xs font-medium transition-all',
              'hover:border-primary/60 hover:bg-muted/50',
            )}
          >
            {p.packageName} ({p.sessionsRemaining}/{p.sessionsTotal})
          </button>
        ))}
      </div>
    </div>
  )
}
