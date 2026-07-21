import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/hooks/useClientCrm', () => ({
  useUpsertClientNote: vi.fn(() => ({ mutate: vi.fn() })),
  useTags: vi.fn(() => ({ data: [] })),
  useAssignTag: vi.fn(() => ({ mutate: vi.fn() })),
  useRemoveTag: vi.fn(() => ({ mutate: vi.fn() })),
}))

vi.mock('@/components/master/StarRatingInput', () => ({
  StarRatingInput: ({ value }: { value: number }) =>
    React.createElement('div', { 'data-testid': 'star-rating' }, `Rating: ${value}`),
}))

vi.mock('@/components/master/PredictedRebookingCard', () => ({
  PredictedRebookingCard: () => React.createElement('div', { 'data-testid': 'rebook-card' }),
}))

import { ClientCardOverviewTab } from '../ClientCardOverviewTab'

const client = {
  id: 'c1',
  name: 'Анна',
  totalVisits: 12,
  totalSpendRubles: 18000,
  avgSpendRubles: 1500,
  avgVisitIntervalDays: 28,
  internalRating: 4,
  alert: '',
  birthday: null,
  tags: [],
  segment: 'REGULAR' as const,
  riskLevel: 'LOW' as const,
  predictedRebookingDate: null,
  lastVisitAt: '2025-06-01T00:00:00Z',
  phone: null,
}

describe('ClientCardOverviewTab', () => {
  it('renders stat cards with visit and spend data', () => {
    render(<ClientCardOverviewTab clientId="c1" client={client as never} />)
    expect(screen.getByText('12')).toBeInTheDocument() // totalVisits
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/18\s*000/) // totalSpendRubles (may have nbsp)
  })

  it('renders star rating component', () => {
    render(<ClientCardOverviewTab clientId="c1" client={client as never} />)
    expect(screen.getByTestId('star-rating')).toBeInTheDocument()
    expect(screen.getByText(/Rating: 4/)).toBeInTheDocument()
  })

  it('renders segment section', () => {
    render(<ClientCardOverviewTab clientId="c1" client={client as never} />)
    // Segment classification container is rendered (robust vs arbitrary length).
    expect(screen.getByTestId('segments-section')).toBeInTheDocument()
  })

  it('does not show risk badge when risk is LOW', () => {
    render(<ClientCardOverviewTab clientId="c1" client={client as never} />)
    // HIGH/MEDIUM risk labels should NOT be present
    expect(document.body.textContent).not.toMatch(/Высокий риск|HIGH/i)
  })

  it('shows risk badge when risk is HIGH', () => {
    render(<ClientCardOverviewTab clientId="c1" client={{ ...client, riskLevel: 'HIGH' } as never} />)
    expect(document.body.textContent).toMatch(/Высокий|HIGH|risk/i)
  })

  it('renders predicted rebooking card', () => {
    render(<ClientCardOverviewTab clientId="c1" client={client as never} />)
    expect(screen.getByTestId('rebook-card')).toBeInTheDocument()
  })

  // M4 — the per-tag ✕ was a bare 12px icon inside the chip.
  it('the remove-tag control is a real 44px box on coarse pointers', () => {
    const tagged = { ...client, tags: [{ id: 't1', name: 'VIP', color: null }] }
    render(<ClientCardOverviewTab clientId="c1" client={tagged as never} />)
    const remove = screen.getByLabelText('Убрать тег VIP')
    expect(remove.className).toContain('[@media(pointer:coarse)]:size-11')
  })
})
