import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  salonsApi: {
    getById: vi.fn(),
  },
  mastersApi: {
    list: vi.fn(),
  },
}))

import SalonPublicPage from '../[id]/page'
import { salonsApi, mastersApi } from '@/lib/api'

const mockGetById = vi.mocked(salonsApi.getById)
const mockList = vi.mocked(mastersApi.list)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

describe('SalonPublicPage', () => {
  it('renders salon name and master count', async () => {
    mockGetById.mockResolvedValue({
      data: {
        success: true,
        data: { id: 's1', name: 'Luxe Studio', logoUrl: null, primaryColor: '#FF0000', masterCount: 3, createdAt: '2025-01-01' },
      },
    } as never)
    mockList.mockResolvedValue({
      data: { success: true, data: [] },
    } as never)

    await act(async () => {
      render(
        <React.Suspense fallback={null}>
          <SalonPublicPage params={Promise.resolve({ id: 's1' })} />
        </React.Suspense>,
        { wrapper },
      )
    })

    await waitFor(() => {
      expect(screen.getByText('Luxe Studio')).toBeInTheDocument()
    })
    expect(screen.getByText('3 мастера')).toBeInTheDocument()
  })

  it('renders masters list', async () => {
    mockGetById.mockResolvedValue({
      data: {
        success: true,
        data: { id: 's1', name: 'Studio', logoUrl: null, primaryColor: '#000', masterCount: 1, createdAt: '2025-01-01' },
      },
    } as never)
    mockList.mockResolvedValue({
      data: {
        success: true,
        data: [
          { id: 'm1', displayName: 'Анна', city: 'Moscow', services: [{ id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true, sortOrder: 0, autoConfirm: false }], averageRating: null, reviewCount: 0 },
        ],
      },
    } as never)

    await act(async () => {
      render(
        <React.Suspense fallback={null}>
          <SalonPublicPage params={Promise.resolve({ id: 's1' })} />
        </React.Suspense>,
        { wrapper },
      )
    })

    await waitFor(() => {
      expect(screen.getByText('Анна')).toBeInTheDocument()
    })
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
  })

  it('shows error when salon not found', async () => {
    mockGetById.mockRejectedValue(new Error('Not found'))
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)

    await act(async () => {
      render(
        <React.Suspense fallback={null}>
          <SalonPublicPage params={Promise.resolve({ id: 'bad' })} />
        </React.Suspense>,
        { wrapper },
      )
    })

    await waitFor(() => {
      expect(screen.getByText('Салон не найден')).toBeInTheDocument()
    })
  })

  it('shows empty state when no masters', async () => {
    mockGetById.mockResolvedValue({
      data: {
        success: true,
        data: { id: 's1', name: 'Empty Salon', logoUrl: null, primaryColor: '#000', masterCount: 0, createdAt: '2025-01-01' },
      },
    } as never)
    mockList.mockResolvedValue({
      data: { success: true, data: [] },
    } as never)

    await act(async () => {
      render(
        <React.Suspense fallback={null}>
          <SalonPublicPage params={Promise.resolve({ id: 's1' })} />
        </React.Suspense>,
        { wrapper },
      )
    })

    await waitFor(() => {
      expect(screen.getByText('В салоне пока нет мастеров')).toBeInTheDocument()
    })
  })
})
