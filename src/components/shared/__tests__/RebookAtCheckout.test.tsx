import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Booking } from '@/types/api'

// ResponsiveSheet → passthrough that renders children only while open (mirrors real open-gating
// without pulling Radix Dialog's portal into jsdom).
vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="sheet">{children}</div> : null,
}))
vi.mock('@/components/master/calendar/WalkInBookingSheet', () => ({
  WalkInBookingSheet: ({ open }: { open: boolean }) => (open ? <div data-testid="walkin">walk-in</div> : null),
}))
const getMyProfile = vi.fn(() => Promise.resolve({ data: { data: { services: [] } } }))
vi.mock('@/lib/api', () => ({ mastersApi: { getMyProfile: () => getMyProfile() } }))

import { RebookAtCheckout } from '../RebookAtCheckout'

const booking = {
  id: 'b1',
  clientId: 'c1',
  client: { name: 'Анна' },
  service: { id: 's1', title: 'Стрижка' },
} as unknown as Booking

function renderSheet(props: Partial<React.ComponentProps<typeof RebookAtCheckout>> = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const onClose = vi.fn()
  const utils = render(
    <QueryClientProvider client={qc}>
      <RebookAtCheckout booking={booking} open onClose={onClose} {...props} />
    </QueryClientProvider>,
  )
  return { onClose, ...utils }
}

describe('RebookAtCheckout', () => {
  beforeEach(() => getMyProfile.mockClear())

  it('prompts to rebook the completed-visit client', () => {
    renderSheet()
    expect(screen.getByText('Записать Анна снова?')).toBeInTheDocument()
    expect(screen.getByTestId('rebook-checkout-confirm')).toBeInTheDocument()
    expect(screen.getByTestId('rebook-checkout-dismiss')).toBeInTheDocument()
  })

  it('opens the walk-in flow on confirm and hides the prompt', async () => {
    renderSheet()
    fireEvent.click(screen.getByTestId('rebook-checkout-confirm'))
    // Prompt collapses (open && !walkInOpen → false) and the walk-in sheet mounts.
    expect(screen.queryByTestId('rebook-checkout-confirm')).not.toBeInTheDocument()
    expect(await screen.findByTestId('walkin')).toBeInTheDocument()
  })

  it('calls onClose when dismissed', () => {
    const { onClose } = renderSheet()
    fireEvent.click(screen.getByTestId('rebook-checkout-dismiss'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('renders nothing while closed', () => {
    renderSheet({ open: false })
    expect(screen.queryByTestId('rebook-checkout-confirm')).not.toBeInTheDocument()
    expect(screen.queryByTestId('walkin')).not.toBeInTheDocument()
  })
})
