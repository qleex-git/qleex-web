import type { MasterService, ServiceVariant, PaymentMode, SavedPaymentMethod } from '@/types/api'

// 'date' is the merged date+time step (calendar + inline slots); the old standalone 'slot' step is gone.
export type Step = 'service' | 'variant' | 'date' | 'confirm' | 'done'

export interface ConfirmViewModel {
  masterName: string
  serviceTitle: string
  variantName?: string
  slotDate: string
  slotTime: string
  price: number
  /** Combo — additional services added to the primary (variant-less). */
  additionalServices?: { id: string; title: string; price: number }[]
  cancellationWindowHours: number
  /**
   * V41 — master tax status for ЗоЗПП ст.10 disclosure.
   * NOT_SET / undefined → fallback "статус указан в профиле мастера".
   */
  masterTaxStatus?: 'NOT_SET' | 'NPD' | 'IP' | 'OOO'
  /** V41 — masked ИНН ("7736**07543") for public disclosure. */
  masterInnMasked?: string
  /** V41 — whether master's ИНН has been verified by ФНС. */
  masterInnVerified?: boolean
}

export interface PaymentViewModel {
  savedCards: SavedPaymentMethod[]
  selectedCardId: string | null
  saveNewCard: boolean
  paymentMode: PaymentMode
  showModeSelector: boolean
  effectivePrice: number
  breakdownLabel: string
  promoState: { code: string | null; discount: number }
  giftCardState: { code: string | null; deduction: number }
  selectedPackageId: string | null
}

export interface PaymentActions {
  onCardSelect: (id: string | null) => void
  onSaveNewCardChange: (v: boolean) => void
  onPaymentModeChange: (mode: PaymentMode) => void
  onPromoApply: (code: string, discount: number) => void
  onPromoClear: () => void
  onGiftCardApply: (code: string, deduction: number) => void
  onGiftCardClear: () => void
  onPackageSelect: (id: string | null) => void
}

interface Slot {
  startsAt: string
  endsAt: string
}

export interface BookingFlowReturn {
  currentStep: Step
  stepMotion: { className?: string }
  titles: Record<Step, string>
  contentRef: React.RefObject<HTMLDivElement | null>

  servicesStep: {
    services: MasterService[]
    selectedServiceId?: string
    serviceUnavailable: boolean
    onSelectService: (s: MasterService) => void
  }
  variantStep: {
    variants: ServiceVariant[]
    hasVariants: boolean
    selected: ServiceVariant | null
    onSelectVariant: (v: ServiceVariant) => void
  }
  dateStep: {
    date: string
    minDate: string
    masterId?: string
    /** Selected service — lets the date step surface the master's nearest free slot. */
    serviceId?: string
    /** Master-timezone time formatter (shared with the slot step) for the «nearest free» pin. */
    formatTime: (iso: string) => string
    onDateChange: (d: string) => void
    onNext: () => void
    /** Combo — variant-less services the client can add before picking a slot. */
    comboServices: MasterService[]
    selectedComboIds: string[]
    onToggleCombo: (id: string) => void
  }
  slotStep: {
    slots: Slot[] | undefined
    isLoading: boolean
    selectedSlot: Slot | null
    formatTime: (iso: string) => string
    onSelectSlot: (s: Slot) => void
    onBackToDate: () => void
  }
  // T2.1 — context for the client WaitlistSheet (join the queue from the no-slots state). Null until a
  // service is chosen. `desiredDate` is 'yyyy-MM-dd'. Flag/auth gating happens in the consumer.
  waitlistContext: {
    masterId: string
    masterDisplayName: string
    serviceId: string
    serviceName: string
    desiredDate: string
  } | null
  confirmStep: {
    viewModel: ConfirmViewModel | null
    payment: PaymentViewModel
    paymentActions: PaymentActions
    clientRequest: string
    isSubmitting: boolean
    isRedirecting: boolean
    serviceId: string
    masterId: string
    onClientRequestChange: (text: string) => void
    onConfirm: () => void
  }
  doneStep: {
    masterId: string
    onClose: () => void
    onGoToBookings: () => void
    /** Undefined until a service is known — the CTA must never render as a dead end. */
    onBookAgain?: () => void
  }

  showCloseAlert: boolean
  onCloseAlertChange: (v: boolean) => void
  confirmClose: () => void
  handleOpenChange: (v: boolean) => void
  handleBack: () => void

  /**
   * Email-required guard handshake (PR-7). When the backend rejects
   * createBooking with `errorCode = EMAIL_REQUIRED_FOR_BOOKING`, this state
   * goes `open=true` and BookingSheet renders `<EmailAddDialog>`. On
   * successful add the consumer calls `onVerified` which retries
   * handleConfirm. With `app.email.required-for-booking.enabled=false`
   * (PR-6 ship state) `open` never becomes true.
   */
  emailDialog: {
    open: boolean
    reason: 'MISSING' | 'SUPPRESSED'
    onOpenChange: (v: boolean) => void
    onVerified: () => void
  }
}
