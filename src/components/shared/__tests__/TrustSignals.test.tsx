import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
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
    // completed + member_since = 2 (phone_verified removed — all masters are verified)
    expect(container.children).toHaveLength(2)
  })
})

describe('formatMemberSince', () => {
  // formatMemberSince reads `new Date()` for "now" — pin it so branch boundaries
  // (10 d / 90 d / 365 d) don't shift under slow CI clocks. Anchor: 2026-05-19.
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-05-19T12:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns "Недавно на платформе" for recent dates', () => {
    // 10 days before the anchor → floor(10 / 30.44) = 0 months → "Недавно".
    const recent = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
    expect(formatMemberSince(recent)).toBe('Недавно на платформе')
  })

  it('returns months for 1-11 month tenure', () => {
    // 90 days before the anchor → floor(90 / 30.44) = 2 months → "На платформе 2 мес".
    const threeMonthsAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
    expect(formatMemberSince(threeMonthsAgo)).toMatch(/На платформе \d+ мес/)
  })

  it('returns "С {month} {year}" for 12+ months', () => {
    // 2024-03-01 → ~26 months before anchor → 12+ branch → "С март… 2024".
    expect(formatMemberSince('2024-03-01T00:00:00Z')).toMatch(/С март\w* 2024/)
  })
})
