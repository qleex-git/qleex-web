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

import HomePage from '../page'

function renderWithCtx(ctx = 'dev') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc },
      React.createElement(HostContextProvider, { value: ctx as never },
        React.createElement(HomePage)
      )
    )
  )
}

describe('HomePage', () => {
  it('renders hero heading', () => {
    renderWithCtx()
    expect(screen.getByText(/Мгновенная запись/)).toBeInTheDocument()
  })

  it('renders CTA button linking to /masters', () => {
    renderWithCtx()
    const links = screen.getAllByRole('link', { name: /Найти мастера/ })
    expect(links.some(l => l.getAttribute('href') === '/masters')).toBe(true)
  })

  it('renders how-it-works steps', () => {
    renderWithCtx()
    expect(screen.getByText('Найдите услугу')).toBeInTheDocument()
    expect(screen.getByText('Выберите мастера')).toBeInTheDocument()
    expect(screen.getByText('Готово!')).toBeInTheDocument()
  })

  it('renders MasterCtaBanner on client ctx', () => {
    renderWithCtx('client')
    expect(screen.getByText('Вы мастер?')).toBeInTheDocument()
    expect(screen.getByText('Создайте профиль и получайте записи от клиентов')).toBeInTheDocument()
    expect(screen.getByText('Войти как мастер')).toBeInTheDocument()
  })

  it('renders MasterCtaBanner on dev ctx', () => {
    renderWithCtx('dev')
    expect(screen.getByText('Вы мастер?')).toBeInTheDocument()
  })

  it('does NOT render MasterCtaBanner on master ctx', () => {
    renderWithCtx('master')
    expect(screen.queryByText('Вы мастер?')).not.toBeInTheDocument()
  })

  it('does NOT render MasterCtaBanner on admin ctx', () => {
    renderWithCtx('admin')
    expect(screen.queryByText('Вы мастер?')).not.toBeInTheDocument()
  })
})
