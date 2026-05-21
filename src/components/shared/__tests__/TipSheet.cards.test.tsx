import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { SavedPaymentMethod } from '@/types/api'

const mockTipMutate = vi.fn()
vi.mock('@/hooks/useTips', () => ({
  useTipMaster: () => ({
    mutate: mockTipMutate,
    isPending: false,
  }),
}))

const mockCards: SavedPaymentMethod[] = [
  {
    id: 'card-1',
    paymentMethodType: 'BANK_CARD',
    cardType: 'Visa',
    cardLast4: '4242',
    cardExpiryMonth: 12,
    cardExpiryYear: 2030,
    isDefault: true,
    createdAt: '2024-01-01T00:00:00Z',
  },
]

let returnCards: SavedPaymentMethod[] = []
vi.mock('@/hooks/useCards', () => ({
  useCards: () => ({ data: returnCards, isLoading: false }),
}))

vi.mock('@/lib/device-id', () => ({
  getDeviceId: () => 'test-device-id',
}))

import { TipSheet } from '../TipSheet'

function renderTipSheet() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(
      QueryClientProvider,
      { client: qc },
      React.createElement(TipSheet, {
        bookingId: 'b1',
        servicePrice: 2000,
        maxTipAmount: 2000,
        onSuccess: vi.fn(),
        onSkip: vi.fn(),
      }),
    ),
  )
}

describe('TipSheet — saved cards integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    returnCards = []
  })

  it('does not show CardSelector when no saved cards', () => {
    returnCards = []
    renderTipSheet()
    expect(screen.queryByText('Способ оплаты')).not.toBeInTheDocument()
  })

  it('shows CardSelector when saved cards exist', () => {
    returnCards = mockCards
    renderTipSheet()
    expect(screen.getByText('Способ оплаты')).toBeInTheDocument()
    expect(screen.getByText(/Visa \*4242/)).toBeInTheDocument()
  })

  it('passes savedPaymentMethodId when card selected and tip submitted', () => {
    returnCards = mockCards
    renderTipSheet()

    // Select saved card
    const radios = screen.getAllByRole('radio')
    fireEvent.click(radios[0]!)

    // Select a preset tip
    fireEvent.click(screen.getByTestId('preset-10'))

    // Submit
    fireEvent.click(screen.getByTestId('tip-submit'))

    expect(mockTipMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        savedPaymentMethodId: 'card-1',
        deviceId: 'test-device-id',
      }),
      expect.anything(),
    )
  })
})
