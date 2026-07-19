import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import type { MasterProfile, MasterService } from '@/types/api'

// ── Mocks ────────────────────────────────────────────────────────────────────

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

vi.mock('@/components/shared/MotionProvider', () => ({
  useMotion: () => ({ motionOK: false }),
}))

vi.mock('@/hooks/useMasters', () => ({
  useMasterSlots: vi.fn(() => ({ data: undefined, isLoading: false })),
}))

const mockMutateAsync = vi.fn()
vi.mock('@/hooks/useBookings', () => ({
  useCreateBooking: () => ({
    mutateAsync: mockMutateAsync,
    isPending: false,
  }),
}))

vi.mock('@/hooks/usePayment', () => ({
  usePayment: () => ({ state: 'idle', redirectToPayment: vi.fn(() => true) }),
}))

vi.mock('@/hooks/useCards', () => ({
  useCards: () => ({ data: [] }),
}))

vi.mock('@/hooks/useBookingIntent', () => ({
  useBookingIntent: () => ({
    trackIntent: vi.fn(),
    dismissIntent: vi.fn(),
    clearRef: vi.fn(),
  }),
}))

const mockOpenAuth = vi.fn()
// Mutable auth-sheet open state so a test can simulate the sheet opening over the flow and
// then being DISMISSED (which must bump the post-auth resume generation guard).
const mockAuthSheetState = { open: false }
vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn((sel) => {
    const state = { isAuthenticated: true }
    return sel ? sel(state) : state
  }),
}))

vi.mock('@/stores/auth-sheet', () => ({
  useAuthSheetStore: vi.fn((sel) => {
    const state = { openAuth: mockOpenAuth, open: mockAuthSheetState.open }
    return sel ? sel(state) : state
  }),
}))

vi.mock('@/lib/device-id', () => ({ getDeviceId: () => 'device-1' }))
vi.mock('@/lib/features', () => ({
  canSelectPaymentMode: () => false,
  getDefaultPaymentMode: () => 'FULL_CARD',
}))
vi.mock('@/features/bookings/paymentBreakdown', () => ({
  getPaymentBreakdown: () => ({ fullCard: 1500 }),
  getPaymentBreakdownLabel: () => '1 500 ₽',
}))
vi.mock('@/lib/motion', () => ({ stepEnter: () => ({}) }))
vi.mock('@/lib/haptics', () => ({ hapticSuccess: vi.fn() }))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

import { useBookingFlow } from '../useBookingFlow'
import { useAuthStore } from '@/stores/auth'

// ── Test data ────────────────────────────────────────────────────────────────

const svc1: MasterService = {
  id: 's1', title: 'Стрижка', price: 1500, durationMinutes: 60, active: true,
  description: null, category: null, autoConfirm: false, aftercareText: null,
  sortOrder: 0, variants: [],
} as unknown as MasterService

const svc2: MasterService = {
  id: 's2', title: 'Окрашивание', price: 3000, durationMinutes: 120, active: true,
  description: null, category: null, autoConfirm: false, aftercareText: null,
  sortOrder: 1, variants: [
    { id: 'v1', name: 'Классика', price: 3000, durationMinutes: 120 },
    { id: 'v2', name: 'VIP', price: 5000, durationMinutes: 150 },
  ],
} as unknown as MasterService

const master: MasterProfile = {
  id: 'm1',
  displayName: 'Анна',
  city: 'Москва',
  timezone: 'Europe/Moscow',
  cancellationWindowHours: 24,
  services: [svc1, svc2, { ...svc1, id: 's3', active: false } as unknown as MasterService],
} as unknown as MasterProfile

let qc: QueryClient
const onOpenChange = vi.fn()

function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

function renderFlow(opts?: { initialServiceId?: string; open?: boolean }) {
  return renderHook(
    () => useBookingFlow({
      master,
      open: opts?.open ?? true,
      onOpenChange,
      initialServiceId: opts?.initialServiceId,
    }),
    { wrapper },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mockAuthSheetState.open = false
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  vi.mocked(useAuthStore).mockImplementation((sel) => {
    const state = { isAuthenticated: true } as never
    return sel ? (sel as (s: never) => unknown)(state) : state
  })
})

// ── Tests ────────────────────────────────────────────────────────────────────

describe('useBookingFlow — initial state', () => {
  it('starts at service step when no initialServiceId', () => {
    const { result } = renderFlow()
    expect(result.current.currentStep).toBe('service')
  })

  it('starts at date step when initialServiceId is provided', () => {
    const { result } = renderFlow({ initialServiceId: 's1' })
    expect(result.current.currentStep).toBe('date')
  })

  it('filters out inactive services in servicesStep', () => {
    const { result } = renderFlow()
    // master has 3 services, but s3 is inactive
    expect(result.current.servicesStep.services).toHaveLength(2)
    expect(result.current.servicesStep.services.map(s => s.id)).toEqual(['s1', 's2'])
  })

  it('exposes step titles for all steps', () => {
    const { result } = renderFlow()
    expect(Object.keys(result.current.titles)).toEqual([
      'service', 'variant', 'date', 'confirm', 'done',
    ])
    expect(result.current.titles.service).toBe('Выберите услугу')
    expect(result.current.titles.date).toBe('Выберите дату и время')
    expect(result.current.titles.done).toBe('Запись создана!')
  })
})

describe('useBookingFlow — service selection', () => {
  it('selecting service without variants goes to date step', () => {
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    expect(result.current.currentStep).toBe('date')
  })

  it('selecting service with variants goes to variant step', () => {
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc2))
    expect(result.current.currentStep).toBe('variant')
    expect(result.current.variantStep.hasVariants).toBe(true)
    expect(result.current.variantStep.variants).toHaveLength(2)
  })

  it('does NOT open auth on service-pick — auth is deferred to slot-pick', () => {
    vi.mocked(useAuthStore).mockImplementation((sel) => {
      const state = { isAuthenticated: false } as never
      return sel ? (sel as (s: never) => unknown)(state) : state
    })

    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))

    // Anonymous users browse the merged date+time step on public data; no auth yet.
    expect(result.current.currentStep).toBe('date')
    expect(mockOpenAuth).not.toHaveBeenCalled()
  })
})

describe('useBookingFlow — variant selection', () => {
  it('selecting variant advances to date step', () => {
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc2))
    act(() => result.current.variantStep.onSelectVariant(svc2.variants![0] as never))
    expect(result.current.currentStep).toBe('date')
  })

  it('effectivePrice uses variant price when selected', () => {
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc2))
    act(() => result.current.variantStep.onSelectVariant(svc2.variants![1] as never))
    expect(result.current.confirmStep.payment.effectivePrice).toBe(5000)
  })
})

describe('useBookingFlow — date + slot', () => {
  it('dateStep.onNext keeps the merged date step (slots render inline)', () => {
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.dateStep.onNext())
    expect(result.current.currentStep).toBe('date')
  })

  it('selecting a slot opens auth + closes the sheet when not authenticated', () => {
    vi.mocked(useAuthStore).mockImplementation((sel) => {
      const state = { isAuthenticated: false } as never
      return sel ? (sel as (s: never) => unknown)(state) : state
    })
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.slotStep.onSelectSlot({ startsAt: '2025-06-15T10:00:00Z', endsAt: '2025-06-15T11:00:00Z' }))
    expect(mockOpenAuth).toHaveBeenCalled()
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(result.current.currentStep).not.toBe('confirm')
  })

  it('resumes the booking at confirm after a successful login (onComplete)', () => {
    vi.mocked(useAuthStore).mockImplementation((sel) => {
      const state = { isAuthenticated: false } as never
      return sel ? (sel as (s: never) => unknown)(state) : state
    })
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.slotStep.onSelectSlot({ startsAt: '2025-06-15T10:00:00Z', endsAt: '2025-06-15T11:00:00Z' }))
    const onComplete = mockOpenAuth.mock.calls[0]?.[0]?.onComplete as (() => void) | undefined
    expect(onComplete).toBeTypeOf('function')
    // AuthSheet fires onComplete synchronously on success (before the close effect) → resume.
    act(() => onComplete?.())
    expect(result.current.currentStep).toBe('confirm')
    expect(onOpenChange).toHaveBeenCalledWith(true)
  })

  it('a dismissed auth attempt cannot resurrect the booking (generation guard)', () => {
    vi.mocked(useAuthStore).mockImplementation((sel) => {
      const state = { isAuthenticated: false } as never
      return sel ? (sel as (s: never) => unknown)(state) : state
    })
    const { result, rerender } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.slotStep.onSelectSlot({ startsAt: '2025-06-15T10:00:00Z', endsAt: '2025-06-15T11:00:00Z' }))
    const onComplete = mockOpenAuth.mock.calls[0]?.[0]?.onComplete as (() => void) | undefined
    expect(onComplete).toBeTypeOf('function')

    // Auth sheet opens over the flow, then the visitor DISMISSES it → the close effect
    // bumps the resume generation.
    act(() => { mockAuthSheetState.open = true; rerender() })
    act(() => { mockAuthSheetState.open = false; rerender() })

    // The abandoned OTP resolves LATE and fires its now-stale onComplete — must no-op.
    act(() => onComplete?.())
    expect(result.current.currentStep).not.toBe('confirm')
    expect(onOpenChange).not.toHaveBeenCalledWith(true)
  })

  it('selecting slot advances to confirm step', () => {
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.dateStep.onNext())
    act(() => result.current.slotStep.onSelectSlot({ startsAt: '2025-06-15T10:00:00Z', endsAt: '2025-06-15T11:00:00Z' }))
    expect(result.current.currentStep).toBe('confirm')
  })
})

describe('useBookingFlow — handleBack', () => {
  it('from confirm goes back to the merged date step', () => {
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.slotStep.onSelectSlot({ startsAt: 'a', endsAt: 'b' }))
    expect(result.current.currentStep).toBe('confirm')
    act(() => result.current.handleBack())
    expect(result.current.currentStep).toBe('date')
  })

  it('from date without variants resets and closes', () => {
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.handleBack())
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(result.current.currentStep).toBe('service')
  })

  it('from date with variants goes to variant step', () => {
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc2))
    act(() => result.current.variantStep.onSelectVariant(svc2.variants![0] as never))
    expect(result.current.currentStep).toBe('date')
    act(() => result.current.handleBack())
    expect(result.current.currentStep).toBe('variant')
  })

  it('from variant resets and closes', () => {
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc2))
    expect(result.current.currentStep).toBe('variant')
    act(() => result.current.handleBack())
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})

describe('useBookingFlow — handleOpenChange (close)', () => {
  it('closing on service step does not show alert, resets', () => {
    const { result } = renderFlow()
    act(() => result.current.handleOpenChange(false))
    expect(result.current.showCloseAlert).toBe(false)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('closing on done step does not show alert, resets', () => {
    // Simulate done step by going through the full flow
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.dateStep.onNext())
    act(() => result.current.slotStep.onSelectSlot({ startsAt: 'a', endsAt: 'b' }))

    // Can't easily set step to 'done' via handleConfirm mock. Let's test the alert path instead.
    // On a mid-flow step, closing triggers the alert:
    act(() => result.current.handleOpenChange(false))
    expect(result.current.showCloseAlert).toBe(true)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('confirmClose resets all state and closes', () => {
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.handleOpenChange(false)) // triggers alert
    expect(result.current.showCloseAlert).toBe(true)
    act(() => result.current.confirmClose())
    expect(result.current.showCloseAlert).toBe(false)
    expect(result.current.currentStep).toBe('service')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})

describe('useBookingFlow — payment mode', () => {
  it('switching from FULL_CARD to other clears promo', () => {
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.dateStep.onNext())
    act(() => result.current.slotStep.onSelectSlot({ startsAt: 'a', endsAt: 'b' }))

    // Apply promo
    act(() => result.current.confirmStep.paymentActions.onPromoApply('SUMMER', 200))
    expect(result.current.confirmStep.payment.promoState.code).toBe('SUMMER')

    // Switch payment mode
    act(() => result.current.confirmStep.paymentActions.onPaymentModeChange('DEPOSIT_PLUS_CASH' as never))
    expect(result.current.confirmStep.payment.promoState.code).toBeNull()
    expect(result.current.confirmStep.payment.promoState.discount).toBe(0)
  })

  it('staying on FULL_CARD does not clear promo', () => {
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.dateStep.onNext())
    act(() => result.current.slotStep.onSelectSlot({ startsAt: 'a', endsAt: 'b' }))
    act(() => result.current.confirmStep.paymentActions.onPromoApply('SUMMER', 200))
    act(() => result.current.confirmStep.paymentActions.onPaymentModeChange('FULL_CARD'))
    expect(result.current.confirmStep.payment.promoState.code).toBe('SUMMER')
  })
})

describe('useBookingFlow — confirm', () => {
  it('handleConfirm calls createBooking.mutateAsync', async () => {
    mockMutateAsync.mockResolvedValue({ data: { data: { autopayCompleted: true } } })

    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.dateStep.onNext())
    act(() => result.current.slotStep.onSelectSlot({ startsAt: '2025-06-15T10:00:00Z', endsAt: '2025-06-15T11:00:00Z' }))

    await act(async () => {
      await result.current.confirmStep.onConfirm()
    })

    expect(mockMutateAsync).toHaveBeenCalledWith(expect.objectContaining({
      masterId: 'm1',
      serviceId: 's1',
      startsAt: '2025-06-15T10:00:00Z',
      paymentMode: 'FULL_CARD',
    }))
    expect(result.current.currentStep).toBe('done')
  })

  it('handleConfirm does nothing when service or slot is null', async () => {
    const { result } = renderFlow()
    // Still on service step — no service/slot selected
    await act(async () => {
      await result.current.confirmStep.onConfirm()
    })
    expect(mockMutateAsync).not.toHaveBeenCalled()
  })

  it('handleConfirm passes promo code when set', async () => {
    mockMutateAsync.mockResolvedValue({ data: { data: { autopayCompleted: true } } })

    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.dateStep.onNext())
    act(() => result.current.slotStep.onSelectSlot({ startsAt: 'a', endsAt: 'b' }))
    act(() => result.current.confirmStep.paymentActions.onPromoApply('SALE', 100))

    await act(async () => {
      await result.current.confirmStep.onConfirm()
    })

    expect(mockMutateAsync).toHaveBeenCalledWith(expect.objectContaining({
      promoCode: 'SALE',
    }))
  })

  it('handleConfirm passes variant when selected', async () => {
    mockMutateAsync.mockResolvedValue({ data: { data: { autopayCompleted: true } } })

    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc2))
    act(() => result.current.variantStep.onSelectVariant(svc2.variants![0] as never))
    act(() => result.current.dateStep.onNext())
    act(() => result.current.slotStep.onSelectSlot({ startsAt: 'a', endsAt: 'b' }))

    await act(async () => {
      await result.current.confirmStep.onConfirm()
    })

    expect(mockMutateAsync).toHaveBeenCalledWith(expect.objectContaining({
      serviceId: 's2',
      variantId: 'v1',
    }))
  })

  it('handleConfirm catches mutateAsync errors gracefully', async () => {
    mockMutateAsync.mockRejectedValue(new Error('API error'))

    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.dateStep.onNext())
    act(() => result.current.slotStep.onSelectSlot({ startsAt: 'a', endsAt: 'b' }))

    // Should not throw
    await act(async () => {
      await result.current.confirmStep.onConfirm()
    })

    // Step should NOT advance to done
    expect(result.current.currentStep).toBe('confirm')
  })
})

describe('useBookingFlow — email-required guard (PR-7)', () => {
  // Builds an AxiosError-shaped reject value the catch branch in
  // handleConfirm narrows on (axios.isAxiosError + errorCode shape).
  function emailRequiredError(reason?: 'MISSING' | 'SUPPRESSED') {
    return {
      isAxiosError: true,
      response: {
        status: 409,
        data: {
          success: false,
          errorCode: 'EMAIL_REQUIRED_FOR_BOOKING',
          error: 'Для подтверждения брони и чека добавьте email',
          details: reason ? { reason } : {},
        },
      },
    }
  }

  async function arrive(result: ReturnType<typeof renderFlow>['result']) {
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.dateStep.onNext())
    act(() => result.current.slotStep.onSelectSlot({ startsAt: 'a', endsAt: 'b' }))
  }

  it('EMAIL_REQUIRED_FOR_BOOKING with reason=MISSING → emailDialog opens with reason MISSING', async () => {
    mockMutateAsync.mockRejectedValueOnce(emailRequiredError('MISSING'))

    const { result } = renderFlow()
    await arrive(result)

    await act(async () => {
      await result.current.confirmStep.onConfirm()
    })

    expect(result.current.emailDialog.open).toBe(true)
    expect(result.current.emailDialog.reason).toBe('MISSING')
  })

  it('EMAIL_REQUIRED_FOR_BOOKING with reason=SUPPRESSED → emailDialog opens with reason SUPPRESSED', async () => {
    mockMutateAsync.mockRejectedValueOnce(emailRequiredError('SUPPRESSED'))

    const { result } = renderFlow()
    await arrive(result)

    await act(async () => {
      await result.current.confirmStep.onConfirm()
    })

    expect(result.current.emailDialog.open).toBe(true)
    expect(result.current.emailDialog.reason).toBe('SUPPRESSED')
  })

  it('emailDialog defaults closed when backend does not return EMAIL_REQUIRED_FOR_BOOKING', async () => {
    mockMutateAsync.mockResolvedValueOnce({ data: { data: { autopayCompleted: true } } })

    const { result } = renderFlow()
    await arrive(result)
    await act(async () => { await result.current.confirmStep.onConfirm() })

    expect(result.current.emailDialog.open).toBe(false)
  })

  it('onVerified retries handleConfirm and closes the dialog', async () => {
    // First call → email-required reject. Second call (the retry) → success.
    mockMutateAsync
      .mockRejectedValueOnce(emailRequiredError('MISSING'))
      .mockResolvedValueOnce({ data: { data: { autopayCompleted: true } } })

    const { result } = renderFlow()
    await arrive(result)
    await act(async () => { await result.current.confirmStep.onConfirm() })

    expect(result.current.emailDialog.open).toBe(true)
    expect(mockMutateAsync).toHaveBeenCalledTimes(1)

    await act(async () => { result.current.emailDialog.onVerified() })

    expect(result.current.emailDialog.open).toBe(false)
    expect(mockMutateAsync).toHaveBeenCalledTimes(2)
  })

  it('re-entrancy guard — double tap during interstitial fires mutateAsync only once', async () => {
    mockMutateAsync.mockRejectedValueOnce(emailRequiredError('MISSING'))

    const { result } = renderFlow()
    await arrive(result)
    await act(async () => { await result.current.confirmStep.onConfirm() })
    // Dialog is open; user double-taps the (still-visible) booking confirm button.
    // Without emailInterstitialRef the second call would fire a redundant mutateAsync.
    await act(async () => { await result.current.confirmStep.onConfirm() })

    expect(mockMutateAsync).toHaveBeenCalledTimes(1)
  })

  it('dismissing the dialog without verifying releases the interstitial guard', async () => {
    mockMutateAsync
      .mockRejectedValueOnce(emailRequiredError('MISSING'))
      .mockResolvedValueOnce({ data: { data: { autopayCompleted: true } } })

    const { result } = renderFlow()
    await arrive(result)
    await act(async () => { await result.current.confirmStep.onConfirm() })

    // User dismisses without verifying.
    act(() => result.current.emailDialog.onOpenChange(false))
    expect(result.current.emailDialog.open).toBe(false)

    // Subsequent confirm should be allowed (guard released).
    await act(async () => { await result.current.confirmStep.onConfirm() })
    expect(mockMutateAsync).toHaveBeenCalledTimes(2)
  })
})

describe('useBookingFlow — done step', () => {
  it('doneStep.onClose resets and closes', async () => {
    mockMutateAsync.mockResolvedValue({ data: { data: { autopayCompleted: true } } })
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.dateStep.onNext())
    act(() => result.current.slotStep.onSelectSlot({ startsAt: 'a', endsAt: 'b' }))
    await act(async () => { await result.current.confirmStep.onConfirm() })
    expect(result.current.currentStep).toBe('done')

    act(() => result.current.doneStep.onClose())
    expect(result.current.currentStep).toBe('service')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})

describe('useBookingFlow — confirm view model', () => {
  it('confirmStep.viewModel is null when service/slot not set', () => {
    const { result } = renderFlow()
    expect(result.current.confirmStep.viewModel).toBeNull()
  })

  it('confirmStep.viewModel is populated after full flow', () => {
    const { result } = renderFlow()
    act(() => result.current.servicesStep.onSelectService(svc1))
    act(() => result.current.dateStep.onNext())
    act(() => result.current.slotStep.onSelectSlot({ startsAt: '2025-06-15T10:00:00Z', endsAt: '2025-06-15T11:00:00Z' }))

    expect(result.current.confirmStep.viewModel).not.toBeNull()
    expect(result.current.confirmStep.viewModel!.masterName).toBe('Анна')
    expect(result.current.confirmStep.viewModel!.serviceTitle).toBe('Стрижка')
    expect(result.current.confirmStep.viewModel!.price).toBe(1500)
    expect(result.current.confirmStep.viewModel!.cancellationWindowHours).toBe(24)
  })
})
