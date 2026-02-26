import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  salonsApi: {
    getMySalon: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    inviteMaster: vi.fn(),
    removeMaster: vi.fn(),
  },
  mastersApi: {
    list: vi.fn(),
  },
}))

vi.mock('@/hooks/useRequireAuth', () => ({
  useRequireAuth: () => true,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: { role: 'MASTER' }, accessToken: 'tok' }),
}))

import SalonPage from '../page'
import { salonsApi, mastersApi } from '@/lib/api'

const mockGetMySalon = vi.mocked(salonsApi.getMySalon)
const mockCreate = vi.mocked(salonsApi.create)
const mockList = vi.mocked(mastersApi.list)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

describe('SalonPage', () => {
  it('shows create form when no salon exists', async () => {
    mockGetMySalon.mockRejectedValue(new Error('Not found'))

    await act(async () => { render(<SalonPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Создать салон' })).toBeInTheDocument()
    })
    expect(screen.getByLabelText('Название салона')).toBeInTheDocument()
  })

  it('shows salon dashboard when salon exists', async () => {
    mockGetMySalon.mockResolvedValue({
      data: {
        success: true,
        data: { id: 's1', name: 'Beauty Studio', primaryColor: '#000000', masterCount: 2, createdAt: '2025-01-01' },
      },
    } as never)
    mockList.mockResolvedValue({
      data: {
        success: true,
        data: [
          { id: 'm1', displayName: 'Мария', city: 'Moscow', services: [], averageRating: null, reviewCount: 0 },
        ],
      },
    } as never)

    await act(async () => { render(<SalonPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByText('Beauty Studio')).toBeInTheDocument()
    })
    expect(screen.getByText('2 мастера')).toBeInTheDocument()
  })

  it('shows masters list in salon dashboard', async () => {
    mockGetMySalon.mockResolvedValue({
      data: {
        success: true,
        data: { id: 's1', name: 'Studio', primaryColor: '#000', masterCount: 1, createdAt: '2025-01-01' },
      },
    } as never)
    mockList.mockResolvedValue({
      data: {
        success: true,
        data: [
          { id: 'm1', displayName: 'Алексей', city: 'SPB', services: [], averageRating: null, reviewCount: 0 },
        ],
      },
    } as never)

    await act(async () => { render(<SalonPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByText('Алексей')).toBeInTheDocument()
    })
    expect(screen.getByText('SPB')).toBeInTheDocument()
  })

  it('shows invite section', async () => {
    mockGetMySalon.mockResolvedValue({
      data: {
        success: true,
        data: { id: 's1', name: 'Studio', primaryColor: '#000', masterCount: 0, createdAt: '2025-01-01' },
      },
    } as never)
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)

    await act(async () => { render(<SalonPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByText('Пригласить мастера')).toBeInTheDocument()
    })
    expect(screen.getByPlaceholderText('ID пользователя (UUID)')).toBeInTheDocument()
  })

  it('creates salon on form submit', async () => {
    mockGetMySalon.mockRejectedValue(new Error('Not found'))
    mockCreate.mockResolvedValue({
      data: {
        success: true,
        data: { id: 's1', name: 'New Salon', primaryColor: '#000000', masterCount: 0, createdAt: '2025-01-01' },
      },
    } as never)

    const user = userEvent.setup()
    await act(async () => { render(<SalonPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Создать салон' })).toBeInTheDocument()
    })

    await user.type(screen.getByLabelText('Название салона'), 'New Salon')
    await user.click(screen.getByRole('button', { name: 'Создать салон' }))

    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledWith({ name: 'New Salon', logoUrl: undefined })
    })
  })
})
