import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HostContextProvider } from '@/hooks/useHostContext'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))

// The page is an async server component now: it fetches the nationwide aggregate for the
// social-proof strip. Stub it to "unavailable" — these cases are about the page shell, and
// the null path is also the one that must never break the page.
vi.mock('@/lib/api/landing-summary', () => ({
  fetchLandingSummary: vi.fn(async () => null),
}))

import HomePage from '../page'

async function renderWithCtx(ctx = 'dev') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  // Await the server component before handing its element tree to RTL.
  const tree = await HomePage()
  return render(
    React.createElement(QueryClientProvider, { client: qc },
      React.createElement(HostContextProvider, { value: ctx as never }, tree)
    )
  )
}

describe('HomePage', () => {
  it('renders hero heading', async () => {
    await renderWithCtx()
    expect(screen.getByText(/Мгновенная запись/)).toBeInTheDocument()
  })

  it('renders CTA button linking to /masters', async () => {
    await renderWithCtx()
    const links = screen.getAllByRole('link', { name: /Найти мастера/ })
    expect(links.some(l => l.getAttribute('href') === '/masters')).toBe(true)
  })

  it('renders how-it-works steps', async () => {
    await renderWithCtx()
    expect(screen.getByText('Найдите услугу')).toBeInTheDocument()
    expect(screen.getByText('Выберите мастера')).toBeInTheDocument()
    expect(screen.getByText('Готово!')).toBeInTheDocument()
  })

  it('renders MasterCtaBanner on client ctx', async () => {
    await renderWithCtx('client')
    expect(screen.getByText('Вы мастер?')).toBeInTheDocument()
    expect(screen.getByText('Создайте профиль и получайте записи от клиентов')).toBeInTheDocument()
    expect(screen.getByText('Войти как мастер')).toBeInTheDocument()
  })

  it('renders MasterCtaBanner on dev ctx', async () => {
    await renderWithCtx('dev')
    expect(screen.getByText('Вы мастер?')).toBeInTheDocument()
  })

  it('does NOT render MasterCtaBanner on master ctx', async () => {
    await renderWithCtx('master')
    expect(screen.queryByText('Вы мастер?')).not.toBeInTheDocument()
  })

  it('does NOT render MasterCtaBanner on admin ctx', async () => {
    await renderWithCtx('admin')
    expect(screen.queryByText('Вы мастер?')).not.toBeInTheDocument()
  })
})
