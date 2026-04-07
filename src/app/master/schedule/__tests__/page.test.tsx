import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getMyProfile: vi.fn(),
  },
}))

import SchedulePage from '../page'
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

describe('Master Schedule Page', () => {
  it('renders "Расписание" heading', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileData } } as never)

    await act(async () => {
      render(<SchedulePage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Рабочее расписание' })).toBeInTheDocument()
    })
  })

  it('shows all 7 day labels', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileData } } as never)

    await act(async () => {
      render(<SchedulePage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByText('Пн')).toBeInTheDocument()
    })
    expect(screen.getByText('Вт')).toBeInTheDocument()
    expect(screen.getByText('Ср')).toBeInTheDocument()
    expect(screen.getByText('Чт')).toBeInTheDocument()
    expect(screen.getByText('Пт')).toBeInTheDocument()
    expect(screen.getByText('Сб')).toBeInTheDocument()
    expect(screen.getByText('Вс')).toBeInTheDocument()
  })

  it('shows "Выходной" for disabled days', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileData } } as never)

    await act(async () => {
      render(<SchedulePage />, { wrapper })
    })

    await waitFor(() => {
      const offDays = screen.getAllByText('Выходной')
      expect(offDays).toHaveLength(7)
    })
  })
})
