import type { MasterService, ServiceVariant, PaymentMode, SavedPaymentMethod } from '@/types/api'

export type Step = 'service' | 'variant' | 'date' | 'slot' | 'confirm' | 'done'

export interface ConfirmViewModel {
  masterName: string
  serviceTitle: string
  variantName?: string
  slotDate: string
  slotTime: string
  price: number
  cancellationWindowHours: number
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
    onDateChange: (d: string) => void
    onNext: () => void
  }
  slotStep: {
    slots: Slot[] | undefined
    isLoading: boolean
    selectedSlot: Slot | null
    formatTime: (iso: string) => string
    onSelectSlot: (s: Slot) => void
    onBackToDate: () => void
  }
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
  }

  showCloseAlert: boolean
  onCloseAlertChange: (v: boolean) => void
  confirmClose: () => void
  handleOpenChange: (v: boolean) => void
  handleBack: () => void
}
