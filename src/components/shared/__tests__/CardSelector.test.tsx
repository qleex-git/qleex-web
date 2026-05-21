import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { CardSelector } from '../CardSelector'
import type { SavedPaymentMethod } from '@/types/api'

const card1: SavedPaymentMethod = {
  id: 'c1',
  paymentMethodType: 'bank_card',
  cardType: 'Visa',
  cardLast4: '4242',
  cardExpiryMonth: 12,
  cardExpiryYear: 2027,
  isDefault: true,
  createdAt: '2024-01-01T00:00:00Z',
}

const card2: SavedPaymentMethod = {
  id: 'c2',
  paymentMethodType: 'bank_card',
  cardType: 'MasterCard',
  cardLast4: '8888',
  cardExpiryMonth: 6,
  cardExpiryYear: 2026,
  isDefault: false,
  createdAt: '2024-02-01T00:00:00Z',
}

const defaultProps = {
  cards: [card1, card2],
  selectedCardId: card1.id,
  onSelectCard: vi.fn(),
  saveNewCard: false,
  onSaveNewCardChange: vi.fn(),
}

beforeEach(() => {
  vi.clearAllMocks()
  defaultProps.onSelectCard = vi.fn()
  defaultProps.onSaveNewCardChange = vi.fn()
})

describe('CardSelector', () => {
  it('renders saved cards as radio options', () => {
    render(<CardSelector {...defaultProps} />)

    expect(screen.getByText(/Visa \*4242/)).toBeInTheDocument()
    expect(screen.getByText(/MasterCard \*8888/)).toBeInTheDocument()
  })

  it('shows "New card" option', () => {
    render(<CardSelector {...defaultProps} />)

    expect(screen.getByText('Новая карта')).toBeInTheDocument()
  })

  it('selecting a card calls onSelectCard', () => {
    render(<CardSelector {...defaultProps} />)

    const radios = screen.getAllByRole('radio')
    // card2 is the second radio
    fireEvent.click(radios[1]!)

    expect(defaultProps.onSelectCard).toHaveBeenCalledWith('c2')
  })

  it('save checkbox only shown when "New card" selected', () => {
    // With a card selected, checkbox should not be visible
    const { rerender } = render(<CardSelector {...defaultProps} selectedCardId="c1" />)

    expect(screen.queryByText('Сохранить карту для быстрой оплаты')).not.toBeInTheDocument()

    // With "New card" selected (null), checkbox should appear
    rerender(<CardSelector {...defaultProps} selectedCardId={null} />)

    expect(screen.getByText('Сохранить карту для быстрой оплаты')).toBeInTheDocument()
  })

  it('save checkbox is NOT pre-checked (152-ФЗ compliance)', () => {
    render(<CardSelector {...defaultProps} selectedCardId={null} saveNewCard={false} />)

    const checkbox = screen.getByRole('checkbox')
    expect(checkbox).not.toBeChecked()
  })

  it('shows "основная" label for default card', () => {
    render(<CardSelector {...defaultProps} />)

    expect(screen.getByText('основная')).toBeInTheDocument()
  })
})
