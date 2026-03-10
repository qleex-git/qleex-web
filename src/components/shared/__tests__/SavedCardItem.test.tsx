import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { SavedCardItem } from '../SavedCardItem'
import type { SavedPaymentMethod } from '@/types/api'

const defaultCard: SavedPaymentMethod = {
  id: 'c1',
  paymentMethodType: 'bank_card',
  cardType: 'Visa',
  cardLast4: '4242',
  cardExpiryMonth: 12,
  cardExpiryYear: 2027,
  isDefault: true,
  createdAt: '2024-01-01T00:00:00Z',
}

const nonDefaultCard: SavedPaymentMethod = {
  id: 'c2',
  paymentMethodType: 'bank_card',
  cardType: 'MasterCard',
  cardLast4: '8888',
  cardExpiryMonth: 6,
  cardExpiryYear: 2026,
  isDefault: false,
  createdAt: '2024-02-01T00:00:00Z',
}

const mirCard: SavedPaymentMethod = {
  id: 'c3',
  paymentMethodType: 'bank_card',
  cardType: 'Mir',
  cardLast4: '1234',
  isDefault: false,
  createdAt: '2024-03-01T00:00:00Z',
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('SavedCardItem', () => {
  it('displays card brand and last4', () => {
    render(<SavedCardItem card={defaultCard} />)

    expect(screen.getByText(/Visa \*4242/)).toBeInTheDocument()
  })

  it('displays Мир for Mir card type', () => {
    render(<SavedCardItem card={mirCard} />)

    expect(screen.getByText(/Мир \*1234/)).toBeInTheDocument()
  })

  it('shows "Основная" badge for default card', () => {
    render(<SavedCardItem card={defaultCard} />)

    expect(screen.getByText('Основная')).toBeInTheDocument()
  })

  it('does not show "Основная" badge for non-default card', () => {
    render(<SavedCardItem card={nonDefaultCard} />)

    expect(screen.queryByText('Основная')).not.toBeInTheDocument()
  })

  it('shows expiry date when available', () => {
    render(<SavedCardItem card={defaultCard} />)

    expect(screen.getByText('до 12/27')).toBeInTheDocument()
  })

  it('dropdown menu shows "Set default" and "Remove" options', async () => {
    const user = userEvent.setup()
    const onSetDefault = vi.fn()
    const onRemove = vi.fn()

    render(
      <SavedCardItem card={nonDefaultCard} onSetDefault={onSetDefault} onRemove={onRemove} />,
    )

    // Open dropdown by clicking the trigger button
    const trigger = screen.getByRole('button')
    await user.click(trigger)

    expect(screen.getByText('Сделать основной')).toBeInTheDocument()
    expect(screen.getByText('Удалить')).toBeInTheDocument()
  })

  it('calls onSetDefault when "Set default" clicked', async () => {
    const user = userEvent.setup()
    const onSetDefault = vi.fn()

    render(<SavedCardItem card={nonDefaultCard} onSetDefault={onSetDefault} onRemove={vi.fn()} />)

    await user.click(screen.getByRole('button'))
    await user.click(screen.getByText('Сделать основной'))

    expect(onSetDefault).toHaveBeenCalledWith('c2')
  })

  it('calls onRemove when "Remove" clicked', async () => {
    const user = userEvent.setup()
    const onRemove = vi.fn()

    render(<SavedCardItem card={nonDefaultCard} onSetDefault={vi.fn()} onRemove={onRemove} />)

    await user.click(screen.getByRole('button'))
    await user.click(screen.getByText('Удалить'))

    expect(onRemove).toHaveBeenCalledWith('c2')
  })

  it('hides "Set default" for already-default card', async () => {
    const user = userEvent.setup()

    render(<SavedCardItem card={defaultCard} onSetDefault={vi.fn()} onRemove={vi.fn()} />)

    await user.click(screen.getByRole('button'))

    expect(screen.queryByText('Сделать основной')).not.toBeInTheDocument()
    expect(screen.getByText('Удалить')).toBeInTheDocument()
  })
})
