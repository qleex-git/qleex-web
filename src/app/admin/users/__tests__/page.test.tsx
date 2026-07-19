import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

let mockSearchParams = new URLSearchParams()
const mockReplace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/admin/users',
  useSearchParams: () => mockSearchParams,
}))

vi.mock('@/lib/admin-api', () => ({
  adminApi: {
    listUsers: vi.fn(),
    changeStatus: vi.fn(),
  },
  handleStaffError: vi.fn(),
  ADMIN_PAGE_SIZE: 50,
}))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector?: (s: unknown) => unknown) => {
    const state = { user: { id: 'actor-id', role: 'SUPER_ADMIN' } }
    return selector ? selector(state) : state
  },
}))

import AdminUsersPage from '../page'
import { adminApi } from '@/lib/admin-api'

const mockListUsers = vi.mocked(adminApi.listUsers)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const activeUser = {
  id: 'u1-abcdef12-3456',
  role: 'CLIENT' as const,
  status: 'ACTIVE' as const,
  createdAt: '2024-01-10T10:00:00Z',
  identifiers: [{ provider: 'PHONE', value: '+79001234567', verified: true }],
}

const suspendedUser = {
  id: 'u2-12345678-abcd',
  role: 'MASTER' as const,
  status: 'SUSPENDED' as const,
  createdAt: '2024-01-11T10:00:00Z',
  identifiers: [{ provider: 'EMAIL', value: 'test@example.com', verified: true }],
}

beforeEach(() => {
  vi.clearAllMocks()
  mockSearchParams = new URLSearchParams()
})

describe('AdminUsersPage', () => {
  it('renders heading', () => {
    mockListUsers.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminUsersPage />, { wrapper })
    expect(screen.getByText('Пользователи')).toBeInTheDocument()
  })

  it('renders user data', async () => {
    mockListUsers.mockResolvedValue({ data: { success: true, data: [activeUser] } } as never)
    render(<AdminUsersPage />, { wrapper })
    await waitFor(() => {
      // DataSurface renders both mobile cards and desktop table
      expect(screen.getAllByText('+79001234567').length).toBeGreaterThanOrEqual(1)
      expect(screen.getAllByText('CLIENT').length).toBeGreaterThanOrEqual(2)
      // Status now renders the RU label, not the raw enum.
      expect(screen.getAllByText('Активен').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('renders role filter buttons', () => {
    mockListUsers.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminUsersPage />, { wrapper })
    expect(screen.getByText('Все')).toBeInTheDocument()
    const buttons = screen.getAllByRole('button')
    const labels = buttons.map((b) => b.textContent)
    expect(labels).toContain('CLIENT')
    expect(labels).toContain('MASTER')
    expect(labels).toContain('ADMIN')
  })

  it('filters users by the role param from the URL (server-side)', async () => {
    mockSearchParams = new URLSearchParams('role=MASTER')
    // Role filtering is server-side: the backend returns only masters for role=MASTER.
    mockListUsers.mockResolvedValue({
      data: { success: true, data: [suspendedUser] },
    } as never)
    render(<AdminUsersPage />, { wrapper })
    await waitFor(() => expect(screen.getAllByText('test@example.com').length).toBeGreaterThanOrEqual(1))

    // The role is passed through to the API, not filtered client-side.
    expect(mockListUsers).toHaveBeenCalledWith(0, 'MASTER', false)
    expect(screen.queryByText('+79001234567')).not.toBeInTheDocument()
  })

  it('clicking a role writes it to the URL (survives nav / back / reload)', async () => {
    mockListUsers.mockResolvedValue({
      data: { success: true, data: [activeUser, suspendedUser] },
    } as never)
    render(<AdminUsersPage />, { wrapper })
    await waitFor(() => expect(screen.getAllByText('+79001234567').length).toBeGreaterThanOrEqual(1))

    const masterBtn = screen.getAllByRole('button').find((b) => b.textContent === 'MASTER')!
    fireEvent.click(masterBtn)
    expect(mockReplace).toHaveBeenCalledWith('/admin/users?role=MASTER', { scroll: false })
  })

  it('searches users by identifier', async () => {
    mockListUsers.mockResolvedValue({
      data: { success: true, data: [activeUser, suspendedUser] },
    } as never)
    render(<AdminUsersPage />, { wrapper })
    await waitFor(() => expect(screen.getAllByText('+79001234567').length).toBeGreaterThanOrEqual(1))

    const input = screen.getByPlaceholderText('Поиск по имени, email, телефону...')
    fireEvent.change(input, { target: { value: 'example.com' } })
    expect(screen.queryByText('+79001234567')).not.toBeInTheDocument()
    expect(screen.getAllByText('test@example.com').length).toBeGreaterThanOrEqual(1)
  })

  it('exposes the consolidated moderation menu for ACTIVE users', async () => {
    mockListUsers.mockResolvedValue({ data: { success: true, data: [activeUser] } } as never)
    render(<AdminUsersPage />, { wrapper })
    await waitFor(() => {
      // Ban/suspend now live behind the shared ⋮ menu (SUPER_ADMIN can change status).
      expect(screen.getAllByLabelText('Действия модерации').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('exposes the consolidated moderation menu for SUSPENDED users', async () => {
    mockListUsers.mockResolvedValue({ data: { success: true, data: [suspendedUser] } } as never)
    render(<AdminUsersPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getAllByLabelText('Действия модерации').length).toBeGreaterThanOrEqual(1)
    })
  })
})
