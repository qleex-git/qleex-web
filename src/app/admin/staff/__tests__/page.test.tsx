import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

let mockRole = 'SUPER_ADMIN'

vi.mock('@/lib/admin-api', () => ({
  adminApi: {
    listStaff: vi.fn(() => Promise.resolve({ data: { data: [] } })),
    listUsers: vi.fn(() => Promise.resolve({ data: { data: [] } })),
    createStaff: vi.fn(),
    removeStaff: vi.fn(),
    reinviteStaff: vi.fn(),
    changeStaffEmail: vi.fn(),
    setStaffPassword: vi.fn(),
    changeStatus: vi.fn(),
  },
  handleStaffError: vi.fn(),
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector?: (s: unknown) => unknown) => {
    const state = { user: { id: 'actor', role: mockRole } }
    return selector ? selector(state) : state
  },
}))
vi.mock('next/link', () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href }, children),
}))

import AdminStaffPage from '../page'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

describe('AdminStaffPage — tab gating', () => {
  it('SUPER_ADMIN sees the Админы tab + the admin invite form', async () => {
    mockRole = 'SUPER_ADMIN'
    render(<AdminStaffPage />, { wrapper })

    expect(screen.getByText('Админы')).toBeInTheDocument()
    expect(screen.getByText('Саппорты')).toBeInTheDocument()
    // Default tab for super-admin is "admins" → admin invite form is shown.
    await waitFor(() => expect(screen.getByText('Пригласить администратора')).toBeInTheDocument())
  })

  it('regular ADMIN does NOT see the Админы tab', async () => {
    mockRole = 'ADMIN'
    render(<AdminStaffPage />, { wrapper })

    expect(screen.queryByText('Админы')).not.toBeInTheDocument()
    expect(screen.getByText('Саппорты')).toBeInTheDocument()
    // Default tab for a regular admin is "supports" → support invite form.
    await waitFor(() => expect(screen.getByText('Пригласить саппорта')).toBeInTheDocument())
  })

  it('always shows the account-management tabs (users + masters)', () => {
    mockRole = 'ADMIN'
    render(<AdminStaffPage />, { wrapper })

    expect(screen.getByText('Пользователи')).toBeInTheDocument()
    expect(screen.getByText('Мастера')).toBeInTheDocument()
  })
})
