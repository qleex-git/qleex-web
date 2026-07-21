import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const h = vi.hoisted(() => ({
  waitlistEnabled: { value: true },
  withAuth: vi.fn((action: () => void) => action()),
  sheetProps: { value: null as Record<string, unknown> | null },
  track: vi.fn(),
  // Day-status grid returned by GET /public/masters/{id}/availability.
  availability: { value: undefined as { date: string; status: string }[] | undefined },
  availabilityArgs: { value: null as unknown[] | null },
}))

vi.mock('@/hooks/usePublicAvailability', () => ({
  usePublicAvailability: (...args: unknown[]) => {
    h.availabilityArgs.value = args
    return { data: h.availability.value }
  },
}))

vi.mock('@/lib/features', () => ({ isWaitlistEnabled: () => h.waitlistEnabled.value }))
vi.mock('@/hooks/useWaitlistLateAuth', () => ({
  useWaitlistLateAuth: () => ({ withAuth: h.withAuth }),
}))
vi.mock('@/lib/analytics', () => ({ track: h.track }))
vi.mock('@/components/shared/WaitlistSheet', () => ({
  WaitlistSheet: (props: Record<string, unknown>) => {
    h.sheetProps.value = props
    return props.open ? <div data-testid="waitlist-sheet" /> : null
  },
}))

import { ProfileWaitlistCta } from '../ProfileWaitlistCta'

const services = [
  { id: 's1', title: 'Маникюр' },
  { id: 's2', title: 'Педикюр' },
]

const baseProps = {
  masterId: 'm1',
  masterDisplayName: 'Мастер Анна',
  services,
  selectedServiceId: null as string | null,
  onNeedService: vi.fn(),
}

/** A 14-day grid where every day carries `status` — the shape the backend always returns. */
function grid(status: string, overrides: Record<number, string> = {}) {
  const start = new Date()
  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date(start)
    d.setDate(d.getDate() + i)
    return { date: d.toLocaleDateString('sv'), status: overrides[i] ?? status }
  })
}

describe('ProfileWaitlistCta', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.waitlistEnabled.value = true
    h.sheetProps.value = null
    h.withAuth.mockImplementation((action: () => void) => action())
    // Default for the behavioural tests below: a master with NO near-term opening.
    h.availability.value = grid('FULLY_BOOKED')
    h.availabilityArgs.value = null
  })

  /* ── Availability gate ─────────────────────────────────────────────
     «Встать в очередь» is for a master a client CANNOT book soon. Offering it
     next to a calendar full of free days cannibalises an ordinary booking. */

  it('renders nothing while the availability grid is still unknown', () => {
    h.availability.value = undefined
    const { container } = render(<ProfileWaitlistCta {...baseProps} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing when the master has an OPEN day in the near-term horizon', () => {
    h.availability.value = grid('CLOSED', { 5: 'OPEN' })
    const { container } = render(<ProfileWaitlistCta {...baseProps} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders when every near-term day is FULLY_BOOKED', () => {
    h.availability.value = grid('FULLY_BOOKED')
    render(<ProfileWaitlistCta {...baseProps} />)
    expect(screen.getByTestId('profile-waitlist-cta')).toBeInTheDocument()
  })

  it('renders when every near-term day is CLOSED (vacation / no schedule)', () => {
    h.availability.value = grid('CLOSED')
    render(<ProfileWaitlistCta {...baseProps} />)
    expect(screen.getByTestId('profile-waitlist-cta')).toBeInTheDocument()
  })

  it('asks the EXISTING availability endpoint for a 14-day window starting today', () => {
    render(<ProfileWaitlistCta {...baseProps} />)
    const [masterId, from, to] = h.availabilityArgs.value as [string, string, string]
    expect(masterId).toBe('m1')
    expect(from).toBe(new Date().toLocaleDateString('sv'))
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000
    expect(days).toBe(13)
  })

  it('renders nothing when the waitlist flag is off', () => {
    h.waitlistEnabled.value = false
    const { container } = render(<ProfileWaitlistCta {...baseProps} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing when the master has no services to queue for', () => {
    const { container } = render(<ProfileWaitlistCta {...baseProps} services={[]} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders the CTA for an anonymous visitor (no hard auth block)', () => {
    render(<ProfileWaitlistCta {...baseProps} />)
    expect(screen.getByTestId('profile-waitlist-cta')).toBeInTheDocument()
  })

  it('asks the page to pick a service first and does NOT open the sheet', () => {
    const onNeedService = vi.fn()
    render(<ProfileWaitlistCta {...baseProps} onNeedService={onNeedService} />)

    fireEvent.click(screen.getByTestId('profile-waitlist-cta'))

    expect(onNeedService).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('waitlist-sheet')).not.toBeInTheDocument()
    expect(h.withAuth).not.toHaveBeenCalled()
  })

  it('opens the sheet with the inline-selected service', () => {
    render(<ProfileWaitlistCta {...baseProps} selectedServiceId="s2" />)

    fireEvent.click(screen.getByTestId('profile-waitlist-cta'))

    expect(screen.getByTestId('waitlist-sheet')).toBeInTheDocument()
    expect(h.sheetProps.value).toMatchObject({
      masterId: 'm1',
      masterDisplayName: 'Мастер Анна',
      serviceId: 's2',
      serviceName: 'Педикюр',
      dateEditable: true,
    })
  })

  it('routes the join through late-auth rather than gating on isAuthenticated', () => {
    // Anonymous: withAuth defers instead of running.
    h.withAuth.mockImplementation(() => {})
    render(<ProfileWaitlistCta {...baseProps} selectedServiceId="s1" />)

    fireEvent.click(screen.getByTestId('profile-waitlist-cta'))

    expect(h.withAuth).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('waitlist-sheet')).not.toBeInTheDocument()
  })

  it('seeds desiredDate to a valid ISO calendar day', () => {
    render(<ProfileWaitlistCta {...baseProps} selectedServiceId="s1" />)
    fireEvent.click(screen.getByTestId('profile-waitlist-cta'))

    expect(h.sheetProps.value?.desiredDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
