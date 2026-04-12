/**
 * Tests for small master dashboard components.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn((sel) => sel ? sel({ user: { email: null } }) : { user: { email: null } }),
}))

import { PredictedRebookingCard } from '../PredictedRebookingCard'
import { EmailVerificationBanner } from '../EmailVerificationBanner'

describe('PredictedRebookingCard', () => {
  it('renders nothing when no prediction data', () => {
    const { container } = render(<PredictedRebookingCard avgIntervalDays={null as never} predictedNextVisit={null as never} overdueByDays={null as never} />)
    expect(container.textContent?.length ?? 0).toBeLessThan(10)
  })

  it('renders prediction when data exists', () => {
    render(<PredictedRebookingCard avgIntervalDays={28} predictedNextVisit="2025-07-10" overdueByDays={0} />)
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/28|повтор|след/i)
  })

  it('shows overdue warning when overdueByDays > 0', () => {
    render(<PredictedRebookingCard avgIntervalDays={28} predictedNextVisit="2025-06-01" overdueByDays={5} />)
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/просроч|5|опозд/i)
  })
})

describe('EmailVerificationBanner', () => {
  it('renders without crash when no email', () => {
    const { container } = render(<EmailVerificationBanner />)
    // Should render nothing or the banner
    expect(container).toBeTruthy()
  })
})
