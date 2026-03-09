import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { TrustSignals, formatMemberSince } from '../TrustSignals'
import type { MasterTrust } from '@/types/api'

const baseTrust: MasterTrust = {
  completedBookings: 0,
  memberSince: '2024-03-01T00:00:00Z',
  hasVerifiedPhone: false,
}

describe('TrustSignals', () => {
  it('renders phone verified badge when hasVerifiedPhone=true', () => {
    render(<TrustSignals trust={{ ...baseTrust, hasVerifiedPhone: true }} />)
    expect(screen.getByTestId('trust-phone_verified')).toBeInTheDocument()
    expect(screen.getByText('Телефон подтверждён')).toBeInTheDocument()
  })

  it('hides phone verified badge when hasVerifiedPhone=false', () => {
    render(<TrustSignals trust={{ ...baseTrust, hasVerifiedPhone: false }} />)
    expect(screen.queryByTestId('trust-phone_verified')).not.toBeInTheDocument()
  })

  it('renders completed bookings count', () => {
    render(<TrustSignals trust={{ ...baseTrust, completedBookings: 42 }} />)
    expect(screen.getByText('42 завершённых визитов')).toBeInTheDocument()
  })

  it('renders humanized member since (not raw days)', () => {
    render(<TrustSignals trust={baseTrust} />)
    // Should show "С марта 2024" or similar — not a raw number
    const text = screen.getByTestId('trust-member_since').textContent
    expect(text).not.toMatch(/^\d+$/)
    expect(text).toBeTruthy()
  })

  it('caps visible chips to max 3', () => {
    const trust: MasterTrust = {
      completedBookings: 10,
      memberSince: '2024-01-01T00:00:00Z',
      hasVerifiedPhone: true,
    }
    render(<TrustSignals trust={trust} />)
    const container = screen.getByTestId('trust-signals')
    // phone_verified + completed + member_since = 3
    expect(container.children).toHaveLength(3)
  })
})

describe('formatMemberSince', () => {
  it('returns "Недавно на платформе" for recent dates', () => {
    const recent = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
    expect(formatMemberSince(recent)).toBe('Недавно на платформе')
  })

  it('returns months for 1-11 month tenure', () => {
    const threeMonthsAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
    expect(formatMemberSince(threeMonthsAgo)).toMatch(/На платформе \d+ мес/)
  })

  it('returns "С {month} {year}" for 12+ months', () => {
    expect(formatMemberSince('2024-03-01T00:00:00Z')).toMatch(/С март\w* 2024/)
  })
})
