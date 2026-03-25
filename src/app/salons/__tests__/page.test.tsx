import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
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

import { SalonDetailClient } from '../[id]/client'
import { mastersApi } from '@/lib/api'

const mockList = vi.mocked(mastersApi.list)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

const salonData = {
  id: 's1',
  name: 'Luxe Studio',
  description: null,
  city: null,
  logoUrl: null,
  primaryColor: '#FF0000',
  masterCount: 3,
  createdAt: '2025-01-01',
}

describe('SalonDetailClient', () => {
  it('renders salon name and master count', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)

    render(<SalonDetailClient salonId="s1" initialSalon={salonData as never} />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('Luxe Studio')).toBeInTheDocument()
    })
    expect(screen.getByText('3 мастера')).toBeInTheDocument()
  })

  it('renders masters list', async () => {
    mockList.mockResolvedValue({
      data: {
        success: true,
        data: [
          { id: 'm1', displayName: 'Анна', city: 'Moscow', services: [{ id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true, sortOrder: 0, autoConfirm: false }], averageRating: null, reviewCount: 0 },
        ],
      },
    } as never)

    render(<SalonDetailClient salonId="s1" initialSalon={salonData as never} />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('Анна')).toBeInTheDocument()
    })
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
  })

  it('shows empty state when no masters', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)

    render(
      <SalonDetailClient salonId="s1" initialSalon={{ ...salonData, masterCount: 0 } as never} />,
      { wrapper },
    )

    await waitFor(() => {
      expect(screen.getByText('В салоне пока нет мастеров')).toBeInTheDocument()
    })
  })
})
