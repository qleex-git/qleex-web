import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'

/** Channel attribution from the ?source= query param (search/favorite/rebook). Default → backend DIRECT. */
function resolveBookingSource(): 'SEARCH' | 'FAVORITE' | 'REBOOK' | 'SHARED' | undefined {
  if (typeof window === 'undefined') return undefined
  const s = new URLSearchParams(window.location.search).get('source')?.toLowerCase()
  if (s === 'search') return 'SEARCH'
  if (s === 'favorite') return 'FAVORITE'
  if (s === 'rebook') return 'REBOOK'
  if (s === 'shared') return 'SHARED' // booking arrived via a link the master shared
  return undefined
}
import { extractErrorCode, extractErrorDetails } from '@/lib/api-error'
import { useMotion } from '@/components/shared/MotionProvider'
import { useMasterSlots } from '@/hooks/useMasters'
import { useCreateBooking } from '@/hooks/useBookings'
import { usePayment } from '@/hooks/usePayment'
import { useCards } from '@/hooks/useCards'
import { getDeviceId } from '@/lib/device-id'
import { canSelectPaymentMode, getDefaultPaymentMode } from '@/lib/features'
import { isPaymentsEnabled } from '@/lib/payments-enabled'
import { getPaymentBreakdown, getPaymentBreakdownLabel } from '@/features/bookings/paymentBreakdown'
import { useAuthStore } from '@/stores/auth'
import { useAuthSheetStore } from '@/stores/auth-sheet'
import { stepEnter } from '@/lib/motion'
import { hapticSuccess } from '@/lib/haptics'
import { useBookingIntent } from '@/hooks/useBookingIntent'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'
import type { MasterProfile, MasterService, ServiceVariant, PaymentMode } from '@/types/api'
import type { Step, BookingFlowReturn } from './types'

function today(): string {
  // Local calendar date (not UTC) — Qleex is a single-country (RU) product, so
  // the client's local day is the correct "today" for the date picker. Using
  // toISOString() (UTC) made `today` roll a day early in the small hours of the
  // morning for UTC+N users. 'sv' locale formats as ISO YYYY-MM-DD.
  return new Date().toLocaleDateString('sv')
}

export function useBookingFlow({
  master,
  open,
  onOpenChange,
  initialServiceId,
}: {
  master: MasterProfile
  open: boolean
  onOpenChange: (v: boolean) => void
  initialServiceId?: string
}): BookingFlowReturn {
  const router = useRouter()
  const { motionOK } = useMotion()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const openAuth = useAuthSheetStore((s) => s.openAuth)
  const authSheetOpen = useAuthSheetStore((s) => s.open)

  // ── State + step transitions ────────────────────────────────────────────

  const [step, setStep] = useState<Step>(initialServiceId ? 'date' : 'service')
  const [service, setService] = useState<MasterService | null>(null)
  const [selectedVariant, setSelectedVariant] = useState<ServiceVariant | null>(null)
  // Combo (sequential) — additional services added to the primary. v1 restricts
  // these to variant-less services so no per-addition variant is required
  // (ServiceBundleResolver errors on a variant-ful service with no variant).
  const [additionalServiceIds, setAdditionalServiceIds] = useState<string[]>([])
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
  const [prefillApplied, setPrefillApplied] = useState(false)

  // PR-7 — email-required guard handshake. `open` flips when the backend
  // returns EMAIL_REQUIRED_FOR_BOOKING from createBooking; reason routes the
  // dialog copy (MISSING vs SUPPRESSED). With the backend flag default-OFF
  // (PR-6 ship state), neither field ever changes from initial.
  const [emailDialogOpen, setEmailDialogOpen] = useState(false)
  const [emailDialogReason, setEmailDialogReason] = useState<'MISSING' | 'SUPPRESSED'>('MISSING')
  // Re-entrancy guard during the email-add interstitial. Without this, the
  // confirmingRef.current = false reset in the handleConfirm finally block
  // would let a second tap on the booking-confirm button fire a redundant
  // createBooking while the dialog is open. The ref stays true from the
  // moment we open the dialog until handleEmailVerified retries the call,
  // gating the confirmingRef early-return at the top of handleConfirm.
  const emailInterstitialRef = useRef(false)

  const contentRef = useRef<HTMLDivElement>(null)
  // Re-entrancy guard: TMA MainButton can fire onClick twice in rapid succession when the
  // user double-taps. Without the ref, both calls win the early-return race and we'd POST
  // /bookings twice — backend would reject one with a slot-conflict, but the user sees a
  // confusing error toast for what looks like a successful booking.
  const confirmingRef = useRef(false)
  // C1 — set true by the post-auth resume in handleSelectSlot's onComplete so the
  // service-prefill effect (which re-runs when `open` flips back to true) does not
  // clobber the restored 'confirm' step back to 'date'/'variant'.
  const resumeAfterAuthRef = useRef(false)
  // Generation-guard for the post-auth resume (parity with SalonBookingSheet). If the
  // visitor DISMISSES the auth sheet while an OTP verify is still in flight, the frozen
  // onComplete closure would still fire on a late-resolving verify and spontaneously
  // re-open this booking at the confirm step. `authInFlightRef` marks "waiting on auth";
  // the effect below bumps `authGenRef` when the sheet closes without completing, so a
  // stale onComplete (which captured the old generation) fails its check and no-ops.
  const authInFlightRef = useRef(false)
  const authGenRef = useRef(0)

  const { data: slots, isLoading: slotsLoading } = useMasterSlots(
    master.id, date, service?.id ?? '', selectedVariant?.id, additionalServiceIds,
  )
  const createBooking = useCreateBooking()
  const { state: payState, redirectToPayment } = usePayment()
  // Offline Settlement Mode — no payment methods in use, skip the
  // GET /payment-methods network call. Hook is still invoked for Rules of
  // Hooks stability; the `enabled: false` path short-circuits the fetch.
  const { data: savedCards = [] } = useCards({ enabled: isPaymentsEnabled() })
  const { trackIntent, dismissIntent, clearRef } = useBookingIntent()

  // Auth sheet closed while we were waiting on it (dismissed outright, or abandoned at a
  // later mandatory step after tokens already authenticated): drop the in-flight flag and
  // bump the generation so a late-resolving verify's stale onComplete can't resurrect the
  // abandoned booking. On SUCCESS this never runs with the ref still set — AuthSheet fires
  // onComplete synchronously (clearing the ref) BEFORE this effect, so the generation stays
  // matched and the resume goes through.
  useEffect(() => {
    if (!authSheetOpen && authInFlightRef.current) {
      authInFlightRef.current = false
      authGenRef.current += 1
    }
  }, [authSheetOpen])

  function reset() {
    setStep(initialServiceId ? 'date' : 'service')
    setService(null)
    setSelectedVariant(null)
    setAdditionalServiceIds([])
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

  function handleBack() {
    if (step === 'variant') { reset(); onOpenChange(false) }
    else if (step === 'date') {
      if (service?.variants && service.variants.length > 0) setStep('variant')
      else { reset(); onOpenChange(false) }
    }
    else if (step === 'confirm') setStep('date')
  }

  // ── Derived selectors ───────────────────────────────────────────────────

  const showModeSelector = canSelectPaymentMode()
  const activeServices = master.services.filter((s) => s.active)
  const serviceUnavailable = !!(initialServiceId && prefillApplied && !activeServices.some((s) => s.id === initialServiceId))
  const effectivePrice = selectedVariant ? selectedVariant.price : (service?.price ?? 0)

  // Combo (sequential): variant-less, non-primary, active services the client
  // may add. Variant-ful services are excluded — they'd require a per-addition
  // variant the backend resolver demands but this v1 UI doesn't collect.
  const comboServices = service
    ? activeServices.filter((s) => s.id !== service.id && !(s.variants && s.variants.length > 0))
    : []
  const additionalServiceObjs = additionalServiceIds
    .map((id) => activeServices.find((s) => s.id === id))
    .filter((s): s is MasterService => !!s)
  const comboTotalPrice = effectivePrice + additionalServiceObjs.reduce((sum, s) => sum + s.price, 0)

  function toggleAdditionalService(id: string) {
    setAdditionalServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
    // Changing the service set changes the required duration → any slot picked
    // for the old set is no longer valid. Clear it.
    setSlot(null)
  }

  function formatTime(iso: string) {
    return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: master.timezone })
  }

  const titles: Record<Step, string> = {
    service: 'Выберите услугу',
    variant: 'Выберите вариант',
    date: 'Выберите дату и время',
    confirm: 'Подтверждение',
    done: 'Запись создана!',
  }

  // ── Handlers (user intents → state + side effects) ──────────────────────

  function handleOpenChange(v: boolean) {
    if (!v) {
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

  function handleSelectService(s: MasterService) {
    setService(s)
    setSelectedVariant(null)
    setAdditionalServiceIds([])
    track('service_selected', { serviceId: s.id, serviceTitle: s.title, masterId: master.id })
    // Auth is deferred to slot-pick (merged date+time flow): anonymous users browse services,
    // variants, dates and slots on public endpoints, and only sign in to commit to a time.
    track('booking_started', { masterId: master.id })
    setStep(s.variants && s.variants.length > 0 ? 'variant' : 'date')
  }

  function handleSelectVariant(v: ServiceVariant) {
    if (!service) return
    setSelectedVariant(v)
    track('variant_selected', { variantId: v.id, variantName: v.name, serviceId: service.id, masterId: master.id })
    setStep('date')
  }

  function handleSelectDate(d: string) {
    setDate(d)
    // A previously-picked slot is invalid for a new date — clear it so a stale
    // slot can never carry into confirm.
    setSlot(null)
  }

  // Merged date+time step: picking a date just reveals its slots inline (no step change, no auth).
  function handleDateNext() {
    track('date_selected', { date, masterId: master.id })
  }

  function handleSelectSlot(s: { startsAt: string; endsAt: string }) {
    track('slot_selected', { startsAt: s.startsAt, masterId: master.id })
    // Auth gate lives here (commit point). Anonymous users browse freely up to this tap.
    // C1 — this is the highest-value conversion moment: DO NOT reset/discard the
    // selection. Keep the picked slot in state and hand off to the global auth sheet
    // with an onComplete that RESTORES the slot and resumes at the confirm step. The
    // booking sheet is only closed (its state survives — BookingSheet stays mounted);
    // we never reset() and never dismissIntent(), because we still intend to finish
    // this booking.
    if (!isAuthenticated) {
      setSlot(s)
      // Guard the resume against a dismissed-but-still-resolving auth (see authGenRef above).
      authInFlightRef.current = true
      const gen = authGenRef.current
      openAuth({
        registrationContext: 'CLIENT',
        onComplete: () => {
          // Ignore a resurrected onComplete from an auth attempt the visitor dismissed —
          // its generation was bumped when the sheet closed.
          if (authGenRef.current !== gen) return
          authInFlightRef.current = false
          resumeAfterAuthRef.current = true
          setSlot(s)
          setStep('confirm')
          onOpenChange(true)
        },
      })
      onOpenChange(false)
      return
    }
    setSlot(s)
    setStep('confirm')
  }

  function handlePaymentModeChange(mode: PaymentMode) {
    if (!service) return
    setPaymentMode(mode)
    track('payment_method_selected', { method: mode, masterId: master.id, serviceId: service.id })
    if (mode !== 'FULL_CARD') {
      // Promo + gift card only apply to the card-charged amount. Clear BOTH
      // when leaving FULL_CARD so a stale discount/deduction can't ride along
      // into a deposit/cash booking (the gift-card section is hidden in that
      // mode, so it would otherwise be invisible-but-submitted).
      setPromoCode(null)
      setPromoDiscount(0)
      setGiftCardCode(null)
      setGiftCardDeduction(0)
    }
  }

  async function handleConfirm() {
    if (!service || !slot) return
    if (confirmingRef.current || emailInterstitialRef.current) return
    confirmingRef.current = true
    track('booking_confirmed', { masterId: master.id, serviceId: service.id })
    try {
      const paymentsOn = isPaymentsEnabled()
      if (paymentsOn) {
        track('payment_started', { masterId: master.id, serviceId: service.id, amount: comboTotalPrice, paymentMode })
      }
      const bookingSource = resolveBookingSource()
      const result = await createBooking.mutateAsync({
        masterId: master.id,
        serviceId: service.id,
        startsAt: slot.startsAt,
        ...(bookingSource ? { source: bookingSource } : {}),
        ...(clientRequest.trim() ? { clientRequest: clientRequest.trim() } : {}),
        ...(selectedVariant ? { variantId: selectedVariant.id } : {}),
        // Combo: additional variant-less services. No additionalVariantIds —
        // the resolver treats absent variants as base price for each.
        ...(additionalServiceIds.length ? { additionalServiceIds } : {}),
        // Payment-specific fields — omitted in Offline Settlement Mode so the
        // backend mutation stays payment-free even though the policy-off
        // backend would also ignore them.
        ...(paymentsOn && { paymentMode }),
        ...(paymentsOn && promoCode ? { promoCode } : {}),
        ...(paymentsOn && selectedCardId ? { savedPaymentMethodId: selectedCardId, deviceId: getDeviceId() } : {}),
        ...(paymentsOn && !selectedCardId && saveNewCard ? { savePaymentMethod: true, deviceId: getDeviceId() } : {}),
        ...(paymentsOn && giftCardCode ? { giftCardCode } : {}),
        ...(paymentsOn && selectedPackageId ? { clientPackageId: selectedPackageId } : {}),
      })
      track('booking_success', { masterId: master.id, serviceId: service.id })
      clearRef()
      const booking = result.data?.data
      if (booking?.autopayCompleted) {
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
    } catch (err) {
      // EMAIL_REQUIRED_FOR_BOOKING (PR-6 backend) → open the add-email dialog
      // and let the user resolve inline. useCreateBooking.onError suppresses its
      // toast for this errorCode so the dialog is the only signal. Guard's
      // SUPPRESSED branch carries `details.reason = SUPPRESSED`.
      //
      // Wave 6 part 4 — read errorCode + details through the shared
      // helpers so this branch fires under both envelope-guard states.
      if (extractErrorCode(err) === 'EMAIL_REQUIRED_FOR_BOOKING') {
        const reason = extractErrorDetails(err)?.reason
        setEmailDialogReason(reason === 'SUPPRESSED' ? 'SUPPRESSED' : 'MISSING')
        // Hold the interstitial guard before opening — released only after
        // handleEmailVerified completes (success path) or the user dismisses
        // the dialog (cancel path; see handleEmailDialogChange).
        emailInterstitialRef.current = true
        setEmailDialogOpen(true)
      }
      // Other errors handled by useCreateBooking.onError toast.
    } finally {
      confirmingRef.current = false
    }
  }

  // After successful add-email the dialog calls this — close itself, then
  // re-fire handleConfirm. The slot may have been taken in the meantime;
  // the backend slot-conflict path surfaces via createBooking error toast.
  // NOTE: a follow-up could split the toast text by reason (SLOT_CONFLICT
  // vs other) so the user sees that email-add succeeded even when the
  // booking failed — not currently scheduled.
  function handleEmailVerified() {
    // Defence-in-depth: booking creation is authed-only. Unreachable while anon today (this path
    // follows a server EMAIL_REQUIRED error, which needs a Bearer token), but re-assert the gate.
    if (!isAuthenticated) return
    emailInterstitialRef.current = false
    setEmailDialogOpen(false)
    handleConfirm()
  }

  // Dismissal path — user closed the dialog without verifying. Release the
  // interstitial guard so the user can take the next action (close booking,
  // pick a different slot, etc.) without the confirm button silently
  // refusing to fire.
  function handleEmailDialogChange(open: boolean) {
    if (!open) emailInterstitialRef.current = false
    setEmailDialogOpen(open)
  }

  // ── Side effects ────────────────────────────────────────────────────────

  // Service prefill — skip service step when initialServiceId is provided
  useEffect(() => {
    // C1 — the post-auth resume re-opens the sheet with the selection intact and the
    // step already advanced to 'confirm'; don't let prefill reset it back to 'date'.
    if (resumeAfterAuthRef.current) {
      resumeAfterAuthRef.current = false
      return
    }
    if (!open || !initialServiceId) return
    const matched = activeServices.find((s) => s.id === initialServiceId)
    if (matched) {
      setService(matched)
      setSelectedVariant(null)
      setAdditionalServiceIds([])
      setPrefillApplied(true)
      setStep(matched.variants && matched.variants.length > 0 ? 'variant' : 'date')
      track('rebook_service_prefilled', { serviceId: initialServiceId, masterId: master.id })
    } else if (!matched) {
      track('rebook_service_unavailable', { serviceId: initialServiceId, masterId: master.id })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialServiceId, master.id])

  useEffect(() => { contentRef.current?.scrollTo({ top: 0 }) }, [step])
  useEffect(() => { if (step === 'done') hapticSuccess() }, [step])

  useEffect(() => {
    if (step === 'confirm' && service && slot) {
      trackIntent({ masterId: master.id, serviceId: service.id, variantId: selectedVariant?.id, desiredStart: slot.startsAt })
    }
  }, [step, service, slot, selectedVariant, master.id, trackIntent])

  // ── Return: step-scoped view models ─────────────────────────────────────

  // Gift card reduces the charged amount, so fold it into the total fed to the
  // breakdown BEFORE the promo line — otherwise the label text disagreed with
  // the confirm button (which subtracts both promo and gift). Gift only persists
  // in FULL_CARD mode (cleared on mode switch), so deposit/cash is unaffected.
  const breakdownLabel = getPaymentBreakdownLabel(
    getPaymentBreakdown(Math.max(0, comboTotalPrice - giftCardDeduction), paymentMode),
    promoDiscount > 0 ? promoDiscount : undefined,
  )

  return {
    currentStep: step,
    stepMotion: stepEnter(motionOK),
    titles,
    contentRef,

    servicesStep: {
      services: activeServices,
      selectedServiceId: service?.id,
      serviceUnavailable,
      onSelectService: handleSelectService,
    },
    variantStep: {
      variants: service?.variants ?? [],
      hasVariants: !!(service?.variants && service.variants.length > 0),
      selected: selectedVariant,
      onSelectVariant: handleSelectVariant,
    },
    dateStep: {
      date,
      minDate: today(),
      masterId: master.id,
      serviceId: service?.id,
      formatTime,
      onDateChange: handleSelectDate,
      onNext: handleDateNext,
      comboServices,
      selectedComboIds: additionalServiceIds,
      onToggleCombo: toggleAdditionalService,
    },
    slotStep: {
      slots,
      isLoading: slotsLoading,
      selectedSlot: slot,
      formatTime,
      onSelectSlot: handleSelectSlot,
      onBackToDate: () => setStep('date'),
    },
    // T2.1 — everything the client WaitlistSheet needs to join the queue from the no-slots state
    // (service + the chosen day). Null until a service is picked. `date` is already 'yyyy-MM-dd'.
    // The flag gate + auth gate live in the consumer (BookingSheet), not here.
    waitlistContext: service?.id ? {
      masterId: master.id,
      masterDisplayName: master.displayName,
      serviceId: service.id,
      serviceName: service.title,
      desiredDate: date,
    } : null,
    confirmStep: {
      viewModel: service && slot ? {
        masterName: master.displayName,
        serviceTitle: service.title,
        variantName: selectedVariant?.name,
        slotDate: new Date(slot.startsAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'long', timeZone: master.timezone }),
        slotTime: `${formatTime(slot.startsAt)} – ${formatTime(slot.endsAt)}`,
        price: comboTotalPrice,
        additionalServices: additionalServiceObjs.map((s) => ({ id: s.id, title: s.title, price: s.price })),
        cancellationWindowHours: master.cancellationWindowHours,
        masterTaxStatus: master.taxStatus,
        masterInnMasked: master.innMasked,
        masterInnVerified: master.innVerified,
      } : null,
      payment: {
        savedCards,
        selectedCardId,
        saveNewCard,
        paymentMode,
        showModeSelector,
        effectivePrice: comboTotalPrice,
        breakdownLabel,
        promoState: { code: promoCode, discount: promoDiscount },
        giftCardState: { code: giftCardCode, deduction: giftCardDeduction },
        selectedPackageId,
      },
      paymentActions: {
        onCardSelect: setSelectedCardId,
        onSaveNewCardChange: setSaveNewCard,
        onPaymentModeChange: handlePaymentModeChange,
        onPromoApply: (code: string, discount: number) => { setPromoCode(code); setPromoDiscount(discount) },
        onPromoClear: () => { setPromoCode(null); setPromoDiscount(0) },
        onGiftCardApply: (code: string, deduction: number) => { setGiftCardCode(code); setGiftCardDeduction(deduction) },
        onGiftCardClear: () => { setGiftCardCode(null); setGiftCardDeduction(0) },
        onPackageSelect: setSelectedPackageId,
      },
      clientRequest,
      isSubmitting: createBooking.isPending,
      isRedirecting: payState === 'redirecting',
      serviceId: service?.id ?? '',
      masterId: master.id,
      onClientRequestChange: setClientRequest,
      onConfirm: handleConfirm,
    },
    doneStep: {
      masterId: master.id,
      onClose: () => { reset(); onOpenChange(false) },
      onGoToBookings: () => { reset(); onOpenChange(false); router.push('/bookings') },
      // Pre-book the next visit without leaving the sheet: keep the service the visitor
      // just booked, drop the consumed date+slot, and land back on the date step. Only
      // offered once a service is actually known, so the button is never a dead end.
      onBookAgain: service ? () => {
        track('rebook_from_success', { masterId: master.id, serviceId: service.id })
        setSlot(null)
        setDate(today())
        setStep('date')
      } : undefined,
    },

    showCloseAlert,
    onCloseAlertChange: setShowCloseAlert,
    confirmClose,
    handleOpenChange,
    handleBack,
    emailDialog: {
      open: emailDialogOpen,
      reason: emailDialogReason,
      onOpenChange: handleEmailDialogChange,
      onVerified: handleEmailVerified,
    },
  }
}
