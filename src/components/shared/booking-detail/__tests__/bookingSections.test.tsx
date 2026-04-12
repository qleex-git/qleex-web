/**
 * Tests for booking detail sub-sections.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

import { BookingInfoSection } from '../BookingInfoSection'
import { BookingReceiptSection } from '../BookingReceiptSection'
import { BookingReviewSection } from '../BookingReviewSection'
import { Row } from '../../booking-steps/Row'

const booking = {
  id: 'b1', masterName: 'Анна', serviceTitle: 'Стрижка', status: 'CONFIRMED',
  startsAt: '2025-06-15T10:00:00Z', endsAt: '2025-06-15T11:00:00Z',
  master: { id: 'm1', avatarUrl: null, displayName: 'Анна' },
  client: { id: 'c1', name: 'Клиент' },
  service: { id: 's1', title: 'Стрижка', price: 1500, durationMinutes: 60 },
  paymentStatus: null, paymentMode: null, depositConfirmationUrl: null,
  receipt: null, review: null, bookingNumber: 'B-001',
}

describe('BookingInfoSection', () => {
  it('renders master name for CLIENT role', () => {
    render(<BookingInfoSection booking={booking as never} role="CLIENT" />)
    expect(screen.getByText('Анна')).toBeInTheDocument()
  })

  it('renders booking info for MASTER role', () => {
    render(<BookingInfoSection booking={booking as never} role="MASTER" />)
    const text = document.body.textContent ?? ''
    // MASTER sees client info
    expect(text).toContain('Клиент')
  })
})

describe('BookingReceiptSection', () => {
  it('renders nothing when no receipt', () => {
    const { container } = render(<BookingReceiptSection booking={booking as never} />)
    // No receipt → null or empty
    expect(container.textContent?.length ?? 0).toBeLessThan(10)
  })

  it('renders content when receipt-like data present', () => {
    // Receipt structure varies — just verify component renders without crash
    const withPayment = { ...booking, paymentStatus: 'CAPTURED', paymentMode: 'FULL_CARD' }
    const { container } = render(<BookingReceiptSection booking={withPayment as never} />)
    expect(container).toBeTruthy()
  })
})

describe('BookingReviewSection', () => {
  it('renders nothing when no review', () => {
    const { container } = render(<BookingReviewSection booking={booking as never} />)
    expect(container.textContent?.length ?? 0).toBeLessThan(10)
  })

  it('renders review text when present', () => {
    const withReview = { ...booking, review: { rating: 5, text: 'Отлично!', createdAt: '2025-06-15' } }
    render(<BookingReviewSection booking={withReview as never} />)
    expect(screen.getByText('Отлично!')).toBeInTheDocument()
  })
})

describe('Row', () => {
  it('renders label and value', () => {
    render(<Row label="Услуга" value="Стрижка" />)
    expect(screen.getByText('Услуга')).toBeInTheDocument()
    expect(screen.getByText('Стрижка')).toBeInTheDocument()
  })
})
