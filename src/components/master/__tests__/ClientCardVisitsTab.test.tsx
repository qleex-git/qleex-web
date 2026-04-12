import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/hooks/useClientCrm', () => ({
  useClientVisits: vi.fn(),
}))

vi.mock('@/hooks/useSalonClientCrm', () => ({
  useSalonClientVisits: vi.fn(() => ({ data: undefined, isLoading: false })),
}))

import { ClientCardVisitsTab } from '../ClientCardVisitsTab'
import { useClientVisits } from '@/hooks/useClientCrm'

const mockUseClientVisits = vi.mocked(useClientVisits)

beforeEach(() => vi.clearAllMocks())

describe('ClientCardVisitsTab', () => {
  it('shows loading skeletons when loading', () => {
    mockUseClientVisits.mockReturnValue({ data: undefined, isLoading: true } as never)
    const { container } = render(<ClientCardVisitsTab clientId="c1" />)
    expect(container.querySelectorAll('[class*="shimmer"], [class*="animate-pulse"]').length).toBeGreaterThan(0)
  })

  it('shows empty state when no visits', () => {
    mockUseClientVisits.mockReturnValue({ data: [], isLoading: false } as never)
    render(<ClientCardVisitsTab clientId="c1" />)
    expect(screen.getByText(/нет визитов|пока пусто/i)).toBeInTheDocument()
  })

  it('renders visit rows with service name', () => {
    mockUseClientVisits.mockReturnValue({
      data: [{
        id: 'v1', bookingId: 'b1', serviceTitle: 'Стрижка', masterName: 'Анна',
        startsAt: '2025-06-15T10:00:00Z', status: 'COMPLETED', priceRubles: 1500,
        note: null,
      }],
      isLoading: false,
    } as never)
    render(<ClientCardVisitsTab clientId="c1" />)
    expect(screen.getByText('Стрижка')).toBeInTheDocument()
  })

  it('shows status badge for completed visits', () => {
    mockUseClientVisits.mockReturnValue({
      data: [{
        id: 'v1', bookingId: 'b1', serviceTitle: 'Стрижка', masterName: 'Анна',
        startsAt: '2025-06-15T10:00:00Z', status: 'COMPLETED', priceRubles: 1500,
        note: null,
      }],
      isLoading: false,
    } as never)
    render(<ClientCardVisitsTab clientId="c1" />)
    expect(screen.getByText(/Завершен/i)).toBeInTheDocument()
  })
})
