import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/admin-api', () => ({
  adminApi: {
    listPortfolio: vi.fn(),
    moderatePhoto: vi.fn(),
  },
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import AdminPortfolioPage from '../page'
import { adminApi } from '@/lib/admin-api'
import { toast } from 'sonner'

const mockListPortfolio = vi.mocked(adminApi.listPortfolio)
const mockModeratePhoto = vi.mocked(adminApi.moderatePhoto)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const approvedPhoto = {
  id: 'p1',
  url: 'https://cdn.qleex.com/photo1.jpg',
  thumbnailUrl: 'https://cdn.qleex.com/photo1_thumb.jpg',
  moderationStatus: 'APPROVED',
  masterDisplayName: 'Анна Мастер',
  masterId: 'm1',
  createdAt: '2025-01-10T10:00:00Z',
}

const rejectedPhoto = {
  id: 'p2',
  url: 'https://cdn.qleex.com/photo2.jpg',
  thumbnailUrl: null,
  moderationStatus: 'REJECTED',
  masterDisplayName: 'Иван Мастер',
  masterId: 'm2',
  createdAt: '2025-01-11T10:00:00Z',
}

beforeEach(() => vi.clearAllMocks())

describe('AdminPortfolioPage', () => {
  it('renders skeleton while loading', () => {
    mockListPortfolio.mockReturnValue(new Promise(() => {}) as never)
    render(<AdminPortfolioPage />, { wrapper })
    expect(screen.getByText('Портфолио')).toBeInTheDocument()
    expect(screen.getByText('Просмотр и модерация портфолио мастеров')).toBeInTheDocument()
  })

  it('renders photo cards with master name and badge', async () => {
    mockListPortfolio.mockResolvedValue({
      data: { success: true, data: [approvedPhoto, rejectedPhoto] },
    } as never)
    render(<AdminPortfolioPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Анна Мастер')).toBeInTheDocument()
      expect(screen.getByText('Иван Мастер')).toBeInTheDocument()
      expect(screen.getByText('APPROVED')).toBeInTheDocument()
      expect(screen.getByText('REJECTED')).toBeInTheDocument()
    })
  })

  it('shows Отклонить for approved and Восстановить for rejected', async () => {
    mockListPortfolio.mockResolvedValue({
      data: { success: true, data: [approvedPhoto, rejectedPhoto] },
    } as never)
    render(<AdminPortfolioPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Отклонить')).toBeInTheDocument()
      expect(screen.getByText('Восстановить')).toBeInTheDocument()
    })
  })

  it('filter switches refetch', async () => {
    mockListPortfolio.mockResolvedValue({
      data: { success: true, data: [approvedPhoto] },
    } as never)
    render(<AdminPortfolioPage />, { wrapper })
    await waitFor(() => expect(screen.getByText('Анна Мастер')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Одобрено'))
    await waitFor(() => {
      expect(mockListPortfolio).toHaveBeenCalledWith(0, 50, 'APPROVED')
    })
  })

  it('moderate button triggers mutation and shows toast', async () => {
    mockListPortfolio.mockResolvedValue({
      data: { success: true, data: [approvedPhoto] },
    } as never)
    mockModeratePhoto.mockResolvedValue({ data: { success: true } } as never)

    render(<AdminPortfolioPage />, { wrapper })
    await waitFor(() => expect(screen.getByText('Отклонить')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Отклонить'))
    await waitFor(() => {
      expect(mockModeratePhoto).toHaveBeenCalledWith('p1', 'REJECTED')
      expect(toast.success).toHaveBeenCalledWith('Статус обновлён')
    })
  })

  it('shows empty state when no photos', async () => {
    mockListPortfolio.mockResolvedValue({
      data: { success: true, data: [] },
    } as never)
    render(<AdminPortfolioPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Фото не найдены')).toBeInTheDocument()
    })
  })
})
