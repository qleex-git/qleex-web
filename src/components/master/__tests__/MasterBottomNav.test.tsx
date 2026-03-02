import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

let mockPathname = '/master/dashboard'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}))

import { MasterBottomNav } from '../MasterBottomNav'

beforeEach(() => {
  mockPathname = '/master/dashboard'
})

describe('MasterBottomNav', () => {
  it('renders 4 primary tabs and "Ещё" button', () => {
    render(<MasterBottomNav />)
    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Профиль')).toBeInTheDocument()
    expect(screen.getByText('Услуги')).toBeInTheDocument()
    expect(screen.getByText('Ещё')).toBeInTheDocument()
  })

  it('"Ещё" opens Sheet with 4 secondary items', async () => {
    const user = userEvent.setup()
    render(<MasterBottomNav />)

    await user.click(screen.getByText('Ещё'))

    expect(screen.getByText('Расписание')).toBeInTheDocument()
    expect(screen.getByText('Портфолио')).toBeInTheDocument()
    expect(screen.getByText('Подписка')).toBeInTheDocument()
    expect(screen.getByText('Салон')).toBeInTheDocument()
  })

  it('active tab has aria-current="page"', () => {
    mockPathname = '/master/bookings'
    render(<MasterBottomNav />)

    const bookingsLink = screen.getByText('Записи').closest('a')
    expect(bookingsLink).toHaveAttribute('aria-current', 'page')

    const dashboardLink = screen.getByText('Дашборд').closest('a')
    expect(dashboardLink).not.toHaveAttribute('aria-current')
  })

  it('clicking a Sheet item closes the Sheet', async () => {
    const user = userEvent.setup()
    render(<MasterBottomNav />)

    await user.click(screen.getByText('Ещё'))
    expect(screen.getByText('Расписание')).toBeVisible()

    await user.click(screen.getByText('Расписание'))

    // Sheet should be closed — the sheet title "Ещё" (in the SheetHeader) should not be visible
    // The bottom tab "Ещё" button is always visible, but the Sheet heading should disappear
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
