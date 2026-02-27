import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getMyProfile: vi.fn(),
  },
}))

import PortfolioPage from '../page'
import { mastersApi } from '@/lib/api'

const mockGetMyProfile = vi.mocked(mastersApi.getMyProfile)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const profileNoPhotos = {
  id: 'm1',
  userId: 'u1',
  displayName: 'Анна',
  bio: 'Мастер',
  city: 'Москва',
  avatarUrl: null,
  cancellationWindowHours: 24,
  services: [],
  schedule: [],
  portfolio: [],
  isActive: true,
  averageRating: null,
  reviewCount: 0,
  timezone: 'Europe/Moscow',
  createdAt: '2025-01-01T00:00:00Z',
}

const profileWithPhotos = {
  ...profileNoPhotos,
  portfolio: [
    { id: 'p1', url: 'https://example.com/1.jpg', sortOrder: 1 },
  ],
}

beforeEach(() => vi.clearAllMocks())

describe('Master Portfolio Page', () => {
  it('renders "Портфолио" heading', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileNoPhotos } } as never)

    await act(async () => {
      render(<PortfolioPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Портфолио' })).toBeInTheDocument()
    })
  })

  it('shows "0 / 20 фото" counter when no photos', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileNoPhotos } } as never)

    await act(async () => {
      render(<PortfolioPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByText(/0\s*\/\s*20 фото/i)).toBeInTheDocument()
    })
  })

  it('shows empty state when portfolio empty', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileNoPhotos } } as never)

    await act(async () => {
      render(<PortfolioPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByText(/Нет фото/i)).toBeInTheDocument()
    })
  })
})
