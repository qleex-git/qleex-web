import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getMyProfile: vi.fn(),
  },
}))

import ServicesPage from '../page'
import { mastersApi } from '@/lib/api'

const mockGetMyProfile = vi.mocked(mastersApi.getMyProfile)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const profileWithServices = {
  id: 'm1',
  userId: 'u1',
  displayName: 'Анна',
  bio: 'Мастер',
  city: 'Москва',
  avatarUrl: null,
  cancellationWindowHours: 24,
  services: [
    { id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true, sortOrder: 0, autoConfirm: false },
  ],
  schedule: [],
  portfolio: [],
  isActive: true,
  averageRating: null,
  reviewCount: 0,
  timezone: 'Europe/Moscow',
  createdAt: '2025-01-01T00:00:00Z',
}

const profileNoServices = {
  ...profileWithServices,
  services: [],
}

beforeEach(() => vi.clearAllMocks())

describe('Master Services Page', () => {
  it('renders "Услуги" heading', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileWithServices } } as never)

    await act(async () => {
      render(<ServicesPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Услуги' })).toBeInTheDocument()
    })
  })

  it('lists services from profile', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileWithServices } } as never)

    await act(async () => {
      render(<ServicesPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByText('Маникюр')).toBeInTheDocument()
    })
  })

  it('shows empty state when services array empty', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileNoServices } } as never)

    await act(async () => {
      render(<ServicesPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByText(/Нет услуг/i)).toBeInTheDocument()
    })
  })

  it('shows "Добавить" button', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileWithServices } } as never)

    await act(async () => {
      render(<ServicesPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Добавить/i })).toBeInTheDocument()
    })
  })

  it('shows a friendly required-category error (not the raw zod enum dump)', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileWithServices } } as never)
    const user = userEvent.setup({ delay: null })

    await act(async () => {
      render(<ServicesPage />, { wrapper })
    })
    await waitFor(() => expect(screen.getByRole('button', { name: /Добавить/i })).toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: /Добавить/i }))
    await user.type(screen.getByTestId('master-services-title-input'), 'Стрижка')
    await user.type(screen.getByTestId('master-services-price-input'), '1500')

    // Submit without choosing a category.
    fireEvent.submit(screen.getByTestId('master-services-save-btn').closest('form')!)

    await waitFor(() => expect(screen.getByText('Выберите категорию')).toBeInTheDocument())
    expect(screen.queryByText(/Invalid option/i)).not.toBeInTheDocument()
  })
})
