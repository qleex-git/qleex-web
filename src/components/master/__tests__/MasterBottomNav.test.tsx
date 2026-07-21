import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HostContextProvider } from '@/hooks/useHostContext'

let mockPathname = '/master/bookings'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/useNotifications', () => ({
  useUnreadCount: () => ({ data: 2 }),
  UNREAD_KEY: ['notifications', 'unread-count'],
}))

import { MasterBottomNav } from '../MasterBottomNav'
import { expectDrawerDismissed } from '@/test/drawer-assertions'

function renderWithCtx(ctx = 'dev') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc },
      React.createElement(HostContextProvider, { value: ctx as never },
        React.createElement(MasterBottomNav)
      )
    )
  )
}

beforeEach(() => {
  mockPathname = '/master/bookings'
})

describe('MasterBottomNav', () => {
  it('renders 4 primary tabs and "Ещё" button', () => {
    renderWithCtx()
    expect(screen.getByText('Календарь')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    // Chat is now a primary master tab; Профиль moved into the "Ещё" sheet ("Аккаунт" group).
    expect(screen.getByText('Чаты')).toBeInTheDocument()
    expect(screen.getByText('Клиенты')).toBeInTheDocument()
    expect(screen.getByText('Ещё')).toBeInTheDocument()
  })

  it('"Ещё" opens Sheet with secondary items', async () => {
    const user = userEvent.setup()
    renderWithCtx()

    await user.click(screen.getByText('Ещё'))

    expect(screen.getByText('Уведомления')).toBeInTheDocument()
    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Услуги')).toBeInTheDocument()
    expect(screen.getByText('Портфолио')).toBeInTheDocument()
    // «Отзывы» temporarily removed from nav (see reviews-tab-hidden-2026-06-15).
    expect(screen.getByText('Аналитика')).toBeInTheDocument()
  })

  it('active tab has aria-current="page"', () => {
    mockPathname = '/master/bookings'
    renderWithCtx()

    const bookingsLink = screen.getByText('Записи').closest('a')
    expect(bookingsLink).toHaveAttribute('aria-current', 'page')

    const calendarLink = screen.getByText('Календарь').closest('a')
    expect(calendarLink).not.toHaveAttribute('aria-current')
  })

  it('clicking a drawer item closes the drawer', async () => {
    const user = userEvent.setup()
    renderWithCtx()

    await user.click(screen.getByText('Ещё'))
    expect(screen.getByText('Дашборд')).toBeVisible()
    expect(document.querySelector('[data-slot="drawer-content"]')).toHaveAttribute('data-state', 'open')

    await user.click(screen.getByText('Дашборд'))

    // See expectDrawerDismissed for why this is not an unmount assertion.
    await expectDrawerDismissed()
  })

  it('dev: items have /master/ prefix', () => {
    renderWithCtx('dev')
    const bookingsLink = screen.getByText('Записи').closest('a')
    expect(bookingsLink).toHaveAttribute('href', '/master/bookings')
  })

  it('master: items have short paths', () => {
    mockPathname = '/bookings'
    renderWithCtx('master')
    const bookingsLink = screen.getByText('Записи').closest('a')
    expect(bookingsLink).toHaveAttribute('href', '/bookings')
  })
})

// ── M3 tail — /tax and /demand reachable from the phone ──
// The section table is built at module scope (flags evaluated on import), so
// every case needs a fresh module registry after stubbing the env.
describe('MasterBottomNav — «Ещё» finance group (M3 tail)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  async function renderFresh(env: Record<string, string>) {
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value)
    vi.resetModules()
    const { MasterBottomNav: Fresh } = await import('../MasterBottomNav')
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      React.createElement(QueryClientProvider, { client: qc },
        React.createElement(HostContextProvider, { value: 'dev' as never },
          React.createElement(Fresh)
        )
      )
    )
    await userEvent.setup().click(screen.getByText('Ещё'))
  }

  it('shows «Карта спроса» when the demand flag is on', async () => {
    await renderFresh({ NEXT_PUBLIC_DEMAND_ENABLED: 'true' })
    expect(screen.getByText('Карта спроса').closest('a')).toHaveAttribute('href', '/master/demand')
  })

  it('shows «Налоги» when tax + payments are both on', async () => {
    await renderFresh({ NEXT_PUBLIC_TAX_ENABLED: 'true', NEXT_PUBLIC_PAYMENTS_ENABLED: 'true' })
    expect(screen.getByText('Налоги').closest('a')).toHaveAttribute('href', '/master/tax')
  })

  it('hides «Налоги» when payments are off, even with the tax flag on', async () => {
    await renderFresh({ NEXT_PUBLIC_TAX_ENABLED: 'true', NEXT_PUBLIC_PAYMENTS_ENABLED: 'false' })
    expect(screen.queryByText('Налоги')).not.toBeInTheDocument()
  })

  it('hides both when the flags are off', async () => {
    await renderFresh({
      NEXT_PUBLIC_DEMAND_ENABLED: 'false',
      NEXT_PUBLIC_TAX_ENABLED: 'false',
      NEXT_PUBLIC_PAYMENTS_ENABLED: 'false',
    })
    expect(screen.queryByText('Карта спроса')).not.toBeInTheDocument()
    expect(screen.queryByText('Налоги')).not.toBeInTheDocument()
  })
})
