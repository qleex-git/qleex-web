import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mockMutate = vi.fn()
vi.mock('@/hooks/useTips', () => ({
  useTipMaster: () => ({
    mutate: mockMutate,
    isPending: false,
  }),
}))

import { TipSheet } from '../TipSheet'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient()
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const baseProps = {
  bookingId: 'b1',
  servicePrice: 3000,
  maxTipAmount: 3000,
  onSuccess: vi.fn(),
  onSkip: vi.fn(),
}

describe('TipSheet', () => {
  beforeEach(() => {
    mockMutate.mockClear()
    baseProps.onSuccess = vi.fn()
    baseProps.onSkip = vi.fn()
  })

  it('renders percentage preset buttons with computed ruble amounts', () => {
    render(<TipSheet {...baseProps} />, { wrapper })
    // 5% of 3000 = 150, 10% = 300, 20% = 600
    expect(screen.getByTestId('preset-5')).toHaveTextContent('150₽')
    expect(screen.getByTestId('preset-10')).toHaveTextContent('300₽')
    expect(screen.getByTestId('preset-20')).toHaveTextContent('600₽')
  })

  it('hides presets below 50₽ minimum', () => {
    // servicePrice = 500 → 5% = 25₽ (below 50), 10% = 50₽ (ok), 20% = 100₽ (ok)
    render(<TipSheet {...baseProps} servicePrice={500} maxTipAmount={500} />, { wrapper })
    expect(screen.queryByTestId('preset-5')).not.toBeInTheDocument()
    expect(screen.getByTestId('preset-10')).toBeInTheDocument()
    expect(screen.getByTestId('preset-20')).toBeInTheDocument()
  })

  it('hides presets above max tip amount', () => {
    // servicePrice = 3000, maxTipAmount = 100 → 5% = 150 > 100 (hidden), all hidden
    render(<TipSheet {...baseProps} maxTipAmount={100} />, { wrapper })
    expect(screen.queryByTestId('preset-5')).not.toBeInTheDocument()
    expect(screen.queryByTestId('preset-10')).not.toBeInTheDocument()
    expect(screen.queryByTestId('preset-20')).not.toBeInTheDocument()
    // custom is still shown
    expect(screen.getByTestId('preset-custom')).toBeInTheDocument()
  })

  it('submit button disabled when no amount selected', () => {
    render(<TipSheet {...baseProps} />, { wrapper })
    expect(screen.getByTestId('tip-submit')).toBeDisabled()
  })

  it('selecting preset enables submit with correct amount', () => {
    render(<TipSheet {...baseProps} />, { wrapper })
    fireEvent.click(screen.getByTestId('preset-10'))
    expect(screen.getByTestId('tip-submit')).not.toBeDisabled()
    expect(screen.getByTestId('tip-submit')).toHaveTextContent('300₽')
  })

  it('custom amount input shows when "Своя сумма" selected', () => {
    render(<TipSheet {...baseProps} />, { wrapper })
    expect(screen.queryByTestId('custom-amount-input')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('preset-custom'))
    expect(screen.getByTestId('custom-amount-input')).toBeInTheDocument()
  })

  it('custom amount validates min and max', () => {
    render(<TipSheet {...baseProps} />, { wrapper })
    fireEvent.click(screen.getByTestId('preset-custom'))
    const input = screen.getByTestId('custom-amount-input')

    fireEvent.change(input, { target: { value: '10' } })
    expect(screen.getByTestId('custom-error')).toHaveTextContent('Минимум 50₽')

    fireEvent.change(input, { target: { value: '9999' } })
    expect(screen.getByTestId('custom-error')).toHaveTextContent('Максимум')
  })

  it('submit calls mutation with correct bookingId and amountRubles', () => {
    render(<TipSheet {...baseProps} />, { wrapper })
    fireEvent.click(screen.getByTestId('preset-10'))
    fireEvent.click(screen.getByTestId('tip-submit'))
    expect(mockMutate).toHaveBeenCalledWith(
      { bookingId: 'b1', amountRubles: 300 },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })
})
