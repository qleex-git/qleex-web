import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PaymentModeSelector } from '../PaymentModeSelector'

describe('PaymentModeSelector', () => {
  it('renders both payment mode options', () => {
    render(
      <PaymentModeSelector value="DEPOSIT_PLUS_CASH" onChange={vi.fn()} servicePrice={2000} />
    )
    expect(screen.getByTestId('payment-mode-full-card')).toBeInTheDocument()
    expect(screen.getByTestId('payment-mode-deposit-cash')).toBeInTheDocument()
  })

  it('highlights selected FULL_CARD option', () => {
    render(
      <PaymentModeSelector value="FULL_CARD" onChange={vi.fn()} servicePrice={2000} />
    )
    expect(screen.getByTestId('payment-mode-full-card').className).toContain('border-primary')
    expect(screen.getByTestId('payment-mode-deposit-cash').className).not.toContain('border-primary bg-primary')
  })

  it('highlights selected DEPOSIT_PLUS_CASH option', () => {
    render(
      <PaymentModeSelector value="DEPOSIT_PLUS_CASH" onChange={vi.fn()} servicePrice={2000} />
    )
    expect(screen.getByTestId('payment-mode-deposit-cash').className).toContain('border-primary')
  })

  it('calls onChange with FULL_CARD when clicked', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <PaymentModeSelector value="DEPOSIT_PLUS_CASH" onChange={onChange} servicePrice={2000} />
    )
    await user.click(screen.getByTestId('payment-mode-full-card'))
    expect(onChange).toHaveBeenCalledWith('FULL_CARD')
  })

  it('calls onChange with DEPOSIT_PLUS_CASH when clicked', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <PaymentModeSelector value="FULL_CARD" onChange={onChange} servicePrice={2000} />
    )
    await user.click(screen.getByTestId('payment-mode-deposit-cash'))
    expect(onChange).toHaveBeenCalledWith('DEPOSIT_PLUS_CASH')
  })

  it('shows correct breakdown amounts for 2000₽ service', () => {
    render(
      <PaymentModeSelector value="DEPOSIT_PLUS_CASH" onChange={vi.fn()} servicePrice={2000} />
    )
    // DEPOSIT_PLUS_CASH option shows "400 ₽ сейчас + 1600 ₽ мастеру"
    expect(screen.getByTestId('payment-mode-deposit-cash')).toHaveTextContent('400')
    expect(screen.getByTestId('payment-mode-deposit-cash')).toHaveTextContent('1600')
    // FULL_CARD shows total
    expect(screen.getByTestId('payment-mode-full-card')).toHaveTextContent('2000')
  })

  it('renders "Способ оплаты" heading', () => {
    render(
      <PaymentModeSelector value="DEPOSIT_PLUS_CASH" onChange={vi.fn()} servicePrice={1500} />
    )
    expect(screen.getByText('Способ оплаты')).toBeInTheDocument()
  })
})
