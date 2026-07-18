import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))

vi.mock('@/lib/api', () => ({
  salonsApi: {
    getById: vi.fn(),
    getPublicMasters: vi.fn(),
    getPublicServices: vi.fn(),
  },
  mastersApi: {
    list: vi.fn(),
  },
}))

vi.mock('@/hooks/useSalonBooking', () => ({
  useSalonCatalog: () => ({ data: [], isLoading: false }),
  useSalonServiceMasters: () => ({ data: [], isLoading: false }),
  useSalonAnySlots: () => ({ data: [], isLoading: false }),
}))

import { SalonDetailClient } from '../[id]/client'
import { salonsApi } from '@/lib/api'

const mockGetPublicMasters = vi.mocked(salonsApi.getPublicMasters)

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
    mockGetPublicMasters.mockResolvedValue({ data: { success: true, data: [] } } as never)

    render(<SalonDetailClient salonId="s1" initialSalon={salonData as never} />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('Luxe Studio')).toBeInTheDocument()
    })
    expect(screen.getByText('3 мастера')).toBeInTheDocument()
  })

  it('renders masters in team section', async () => {
    mockGetPublicMasters.mockResolvedValue({
      data: {
        success: true,
        data: [
          { id: 'm1', displayName: 'Анна', avatarUrl: null, bio: null, sortOrder: 0, bufferMinutes: 0, vacationStart: null, vacationEnd: null, onVacation: false, schedule: [], services: [], createdAt: '2025-01-01' },
        ],
      },
    } as never)

    render(<SalonDetailClient salonId="s1" initialSalon={salonData as never} />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('Анна')).toBeInTheDocument()
    })
  })

  it('shows empty state when no masters', async () => {
    mockGetPublicMasters.mockResolvedValue({ data: { success: true, data: [] } } as never)

    render(
      <SalonDetailClient salonId="s1" initialSalon={{ ...salonData, masterCount: 0 } as never} />,
      { wrapper },
    )

    await waitFor(() => {
      expect(screen.getByText('В салоне пока нет мастеров')).toBeInTheDocument()
    })
  })
})
