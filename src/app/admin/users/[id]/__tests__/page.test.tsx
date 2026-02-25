import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React, { Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/admin-api', () => ({
  adminApi: {
    getUser: vi.fn(),
    changeRole: vi.fn(),
    changeStatus: vi.fn(),
  },
}))

import AdminUserDetailPage from '../page'
import { adminApi } from '@/lib/admin-api'

const mockGetUser = vi.mocked(adminApi.getUser)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc },
    React.createElement(Suspense, { fallback: React.createElement('div', null, 'Loading...') }, children)
  )
}

const user = {
  id: 'u1-abcdef12-3456-7890',
  role: 'CLIENT' as const,
  status: 'ACTIVE' as const,
  telegramChatId: 12345,
  createdAt: '2024-01-10T10:00:00Z',
  identifiers: [
    { provider: 'PHONE', value: '+79001234567', verified: true },
    { provider: 'TELEGRAM', value: 'tg_user', verified: false },
  ],
}

beforeEach(() => vi.clearAllMocks())

async function renderPage() {
  mockGetUser.mockResolvedValue({ data: { success: true, data: user } } as never)
  await act(async () => {
    render(<AdminUserDetailPage params={Promise.resolve({ id: 'u1' })} />, { wrapper })
  })
}

describe('AdminUserDetailPage', () => {
  it('renders user info', async () => {
    await renderPage()
    await waitFor(() => {
      expect(screen.getByText('u1-abcdef12-3456-7890')).toBeInTheDocument()
      expect(screen.getByText('+79001234567')).toBeInTheDocument()
    })
  })

  it('renders heading', async () => {
    await renderPage()
    await waitFor(() => {
      expect(screen.getByText('Пользователь')).toBeInTheDocument()
    })
  })

  it('renders role buttons', async () => {
    await renderPage()
    await waitFor(() => {
      const buttons = screen.getAllByRole('button')
      const labels = buttons.map((b) => b.textContent)
      expect(labels).toContain('CLIENT')
      expect(labels).toContain('MASTER')
      expect(labels).toContain('ADMIN')
      expect(labels).toContain('SUPPORT')
    })
  })

  it('disables current role button', async () => {
    await renderPage()
    await waitFor(() => {
      const clientButtons = screen.getAllByRole('button').filter((b) => b.textContent === 'CLIENT')
      expect(clientButtons.some((b) => b.hasAttribute('disabled'))).toBe(true)
    })
  })

  it('renders status buttons', async () => {
    await renderPage()
    await waitFor(() => {
      const buttons = screen.getAllByRole('button')
      const labels = buttons.map((b) => b.textContent)
      expect(labels).toContain('ACTIVE')
      expect(labels).toContain('SUSPENDED')
      expect(labels).toContain('BANNED')
    })
  })

  it('renders back link to users list', async () => {
    await renderPage()
    await waitFor(() => {
      const link = screen.getByText('Пользователи')
      expect(link.closest('a')).toHaveAttribute('href', '/admin/users')
    })
  })
})
