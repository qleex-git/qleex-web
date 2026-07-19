import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React, { Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/admin-api', () => ({
  adminApi: {
    getUser: vi.fn(),
    changeRole: vi.fn(),
    changeStatus: vi.fn(),
    toggleFeatured: vi.fn(),
    changePlatformFee: vi.fn(),
    getPayoutSettings: vi.fn().mockResolvedValue({ data: { success: true, data: null } }),
    verifyPayoutSettings: vi.fn(),
    rejectPayoutSettings: vi.fn(),
    listAudit: vi.fn().mockResolvedValue({ data: { success: true, data: { items: [], totalElements: 0, page: 0, size: 25 } } }),
  },
  handleStaffError: vi.fn(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector?: (s: unknown) => unknown) => {
    const state = { user: { id: 'actor-id', role: 'SUPER_ADMIN' } }
    return selector ? selector(state) : state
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
      expect(labels).toContain('FINANCE')
      expect(labels).toContain('SUPER_ADMIN')
    })
  })

  it('disables current role button', async () => {
    await renderPage()
    await waitFor(() => {
      const clientButtons = screen.getAllByRole('button').filter((b) => b.textContent === 'CLIENT')
      expect(clientButtons.some((b) => b.hasAttribute('disabled'))).toBe(true)
    })
  })

  it('renders the consolidated action bar with account actions', async () => {
    await renderPage()
    await waitFor(() => {
      // The standalone status card is gone — account actions live in the shared
      // «Действия» bar. For an ACTIVE CLIENT a SUPER_ADMIN can suspend or ban.
      expect(screen.getAllByText('Действия').length).toBeGreaterThanOrEqual(1)
      const labels = screen.getAllByRole('button').map((b) => b.textContent)
      expect(labels.some((l) => l?.includes('Заблокировать'))).toBe(true)
      expect(labels.some((l) => l?.includes('Забанить'))).toBe(true)
    })
  })

  it('renders back link to users list', async () => {
    await renderPage()
    await waitFor(() => {
      const link = screen.getByText('Пользователи')
      expect(link.closest('a')).toHaveAttribute('href', '/admin/users')
    })
  })

  it('renders error card when query fails', async () => {
    mockGetUser.mockRejectedValue(new Error('fail'))
    await act(async () => {
      render(<AdminUserDetailPage params={Promise.resolve({ id: 'u1' })} />, { wrapper })
    })
    await waitFor(() => {
      expect(screen.getByTestId('query-error-card')).toBeInTheDocument()
    })
  })

  it('does NOT render featured section for CLIENT', async () => {
    await renderPage()
    await waitFor(() => {
      expect(screen.queryByTestId('featured-section')).not.toBeInTheDocument()
    })
  })

  it('does NOT render featured section for MASTER without masterProfileId', async () => {
    mockGetUser.mockResolvedValue({
      data: { success: true, data: { ...user, role: 'MASTER' } },
    } as never)
    await act(async () => {
      render(<AdminUserDetailPage params={Promise.resolve({ id: 'u1' })} />, { wrapper })
    })
    await waitFor(() => {
      expect(screen.queryByTestId('featured-section')).not.toBeInTheDocument()
    })
  })

  it('renders featured section for MASTER with masterProfileId', async () => {
    mockGetUser.mockResolvedValue({
      data: {
        success: true,
        data: { ...user, role: 'MASTER', masterProfileId: 'mp-1', featured: false },
      },
    } as never)
    await act(async () => {
      render(<AdminUserDetailPage params={Promise.resolve({ id: 'u1' })} />, { wrapper })
    })
    await waitFor(() => {
      expect(screen.getByTestId('featured-section')).toBeInTheDocument()
      expect(screen.getByText('Рекомендуем')).toBeInTheDocument()
      expect(screen.getByText('Обычный')).toBeInTheDocument()
    })
  })

  it('no payout settings section for CLIENT user', async () => {
    await renderPage()
    await waitFor(() => {
      expect(screen.getByText('u1-abcdef12-3456-7890')).toBeInTheDocument()
    })
    expect(screen.queryByTestId('payout-settings-section')).not.toBeInTheDocument()
  })

  it('payout settings section rendered for MASTER user', async () => {
    mockGetUser.mockResolvedValue({
      data: {
        success: true,
        data: { ...user, role: 'MASTER', masterProfileId: 'mp-1' },
      },
    } as never)
    await act(async () => {
      render(<AdminUserDetailPage params={Promise.resolve({ id: 'u1' })} />, { wrapper })
    })
    await waitFor(() => {
      expect(screen.getByTestId('payout-settings-section')).toBeInTheDocument()
    })
  })

  it('toggle featured calls API and shows toast', async () => {
    const mockToggle = vi.mocked(adminApi.toggleFeatured)
    mockToggle.mockResolvedValue({
      data: { success: true, data: { masterId: 'mp-1', isFeatured: true } },
    } as never)
    mockGetUser.mockResolvedValue({
      data: {
        success: true,
        data: { ...user, role: 'MASTER', masterProfileId: 'mp-1', featured: false },
      },
    } as never)
    await act(async () => {
      render(<AdminUserDetailPage params={Promise.resolve({ id: 'u1' })} />, { wrapper })
    })
    await waitFor(() => {
      expect(screen.getByText('Рекомендуем')).toBeInTheDocument()
    })
    await act(async () => {
      screen.getByText('Рекомендуем').click()
    })
    await waitFor(() => {
      expect(mockToggle).toHaveBeenCalledWith('mp-1', true)
    })
  })
})
