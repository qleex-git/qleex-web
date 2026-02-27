import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getMyProfile: vi.fn(),
  },
}))

vi.mock('@/stores/city', () => ({
  CITIES: [{ slug: 'moscow', name: 'Москва', timezone: 'Europe/Moscow' }],
  getTimezoneByCity: () => 'Europe/Moscow',
}))

import ProfilePage from '../page'
import { mastersApi } from '@/lib/api'

const mockGetMyProfile = vi.mocked(mastersApi.getMyProfile)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const profileData = {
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

beforeEach(() => vi.clearAllMocks())

describe('Master Profile Page', () => {
  it('renders "Мой профиль" heading when profile loaded', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileData } } as never)

    await act(async () => {
      render(<ProfilePage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Мой профиль' })).toBeInTheDocument()
    })
  })

  it('shows "Создать профиль" button when no profile', async () => {
    mockGetMyProfile.mockRejectedValue({ response: { status: 404 } } as never)

    await act(async () => {
      render(<ProfilePage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Создать профиль/i })).toBeInTheDocument()
    })
  })

  it('shows "Сохранить изменения" button when profile exists', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileData } } as never)

    await act(async () => {
      render(<ProfilePage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Сохранить изменения/i })).toBeInTheDocument()
    })
  })

  it('displays form fields (displayName, city select, bio)', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileData } } as never)

    await act(async () => {
      render(<ProfilePage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Анна')).toBeInTheDocument()
    })
    expect(screen.getByDisplayValue('Мастер')).toBeInTheDocument()
  })
})
