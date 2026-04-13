import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SalonBookingSheet } from '../SalonBookingSheet'

const mockCatalog = [
  { id: 's1', key: 'k1', name: 'Стрижка', durationMinutes: 60, minPriceKopecks: 200000, maxPriceKopecks: 300000, masterCount: 2 },
  { id: 's2', key: 'k2', name: 'Маникюр', durationMinutes: 90, minPriceKopecks: 150000, maxPriceKopecks: 150000, masterCount: 1 },
]

vi.mock('@/hooks/useSalonBooking', () => ({
  useSalonCatalog: vi.fn(() => ({ data: mockCatalog })),
  useSalonServiceMasters: vi.fn(() => ({ data: [] })),
  useSalonAnySlots: vi.fn(() => ({ data: [], isLoading: false })),
}))

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal() as Record<string, unknown>
  return {
    ...actual,
    useMutation: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
    useQueryClient: vi.fn(() => ({ invalidateQueries: vi.fn() })),
  }
})

vi.mock('../ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open, title }: { children: React.ReactNode; open: boolean; title: string }) =>
    open ? <div data-testid="sheet"><h2>{title}</h2>{children}</div> : null,
}))

describe('SalonBookingSheet', () => {
  const baseProps = {
    open: true,
    onOpenChange: vi.fn(),
    salonId: 'salon-1',
    salonName: 'Салон Красоты',
  }

  beforeEach(() => vi.clearAllMocks())

  it('does not render when closed', () => {
    render(<SalonBookingSheet {...baseProps} open={false} />)
    expect(screen.queryByTestId('sheet')).toBeNull()
  })

  it('shows service step title', () => {
    render(<SalonBookingSheet {...baseProps} />)
    expect(screen.getByText('Выберите услугу')).toBeDefined()
  })

  it('renders service catalog', () => {
    render(<SalonBookingSheet {...baseProps} />)
    expect(screen.getByText('Стрижка')).toBeDefined()
    expect(screen.getByText('Маникюр')).toBeDefined()
  })

  it('advances to master step on service click', async () => {
    const user = userEvent.setup()
    render(<SalonBookingSheet {...baseProps} />)
    await user.click(screen.getByText('Стрижка'))
    expect(screen.getByText('Выберите мастера')).toBeDefined()
  })

  it('starts at master step when initialServiceId provided', () => {
    render(<SalonBookingSheet {...baseProps} initialServiceId="s1" />)
    expect(screen.getByText('Выберите мастера')).toBeDefined()
  })
})
