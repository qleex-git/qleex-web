import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getMyProfile: vi.fn(),
    addPortfolioPhoto: vi.fn(),
    deletePortfolioPhoto: vi.fn(),
    reorderPortfolio: vi.fn(),
  },
}))

const mockUpload = vi.fn()
vi.mock('@/hooks/useUpload', () => ({
  useUpload: () => ({ upload: mockUpload, isUploading: false, error: null }),
}))

import PortfolioPage from '../page'
import { mastersApi } from '@/lib/api'

const mockGetMyProfile = vi.mocked(mastersApi.getMyProfile)
const mockAddPhoto = vi.mocked(mastersApi.addPortfolioPhoto)
const mockDeletePhoto = vi.mocked(mastersApi.deletePortfolioPhoto)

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

  it('upload input accepts multiple files (batch work-photo upload)', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileNoPhotos } } as never)

    await act(async () => {
      render(<PortfolioPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByText('Добавить фото работ')).toBeInTheDocument()
    })
    const input = screen.getByLabelText('Загрузить изображение') as HTMLInputElement
    expect(input.multiple).toBe(true)
  })

  it('shows drag handles + reorder hint when there is more than one photo', async () => {
    const withPhotos = {
      ...profileNoPhotos,
      portfolio: [
        { id: 'p1', url: 'https://cdn/1.jpg', thumbnailUrl: null, sortOrder: 0, moderationStatus: 'APPROVED' },
        { id: 'p2', url: 'https://cdn/2.jpg', thumbnailUrl: null, sortOrder: 1, moderationStatus: 'APPROVED' },
      ],
    }
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: withPhotos } } as never)

    await act(async () => {
      render(<PortfolioPage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getAllByLabelText('Перетащить фото')).toHaveLength(2)
    })
    expect(screen.getByText(/Перетащите фото за уголок/i)).toBeInTheDocument()
  })

  // M4 — both overlay controls were size-9 (36px) with no coarse floor.
  it('overlay controls (drag + delete) are 44px on coarse pointers', async () => {
    const withPhotos = {
      ...profileNoPhotos,
      portfolio: [
        { id: 'p1', url: 'https://cdn/1.jpg', thumbnailUrl: null, sortOrder: 0, moderationStatus: 'APPROVED' },
        { id: 'p2', url: 'https://cdn/2.jpg', thumbnailUrl: null, sortOrder: 1, moderationStatus: 'APPROVED' },
      ],
    }
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: withPhotos } } as never)

    await act(async () => {
      render(<PortfolioPage />, { wrapper })
    })

    await waitFor(() => expect(screen.getAllByLabelText('Перетащить фото')).toHaveLength(2))
    for (const handle of screen.getAllByLabelText('Перетащить фото')) {
      expect(handle.className).toContain('[@media(pointer:coarse)]:size-11')
    }
    for (const del of screen.getAllByLabelText('Удалить фото')) {
      expect(del.className).toContain('[@media(pointer:coarse)]:size-11')
    }
  })

  it('hides drag handles when there is a single photo', async () => {
    const onePhoto = {
      ...profileNoPhotos,
      portfolio: [{ id: 'p1', url: 'https://cdn/1.jpg', thumbnailUrl: null, sortOrder: 0, moderationStatus: 'APPROVED' }],
    }
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: onePhoto } } as never)

    await act(async () => {
      render(<PortfolioPage />, { wrapper })
    })

    await waitFor(() => expect(screen.getByLabelText('Удалить фото')).toBeInTheDocument())
    expect(screen.queryByLabelText('Перетащить фото')).not.toBeInTheDocument()
  })

  it('deletes a photo only after confirming — a single ✕ tap does not delete', async () => {
    const onePhoto = {
      ...profileNoPhotos,
      portfolio: [{ id: 'p1', url: 'https://cdn/1.jpg', thumbnailUrl: null, sortOrder: 0, moderationStatus: 'APPROVED' }],
    }
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: onePhoto } } as never)
    mockDeletePhoto.mockResolvedValue({ data: { success: true, data: {} } } as never)

    await act(async () => {
      render(<PortfolioPage />, { wrapper })
    })
    await waitFor(() => expect(screen.getByLabelText('Удалить фото')).toBeInTheDocument())

    // First tap on the corner ✕ opens the confirmation and does NOT delete.
    await act(async () => {
      fireEvent.click(screen.getByLabelText('Удалить фото'))
    })
    expect(screen.getByTestId('portfolio-delete-confirm-dialog')).toBeInTheDocument()
    expect(mockDeletePhoto).not.toHaveBeenCalled()

    // Only the explicit confirm actually deletes — with the right photo id.
    await act(async () => {
      fireEvent.click(screen.getByTestId('portfolio-delete-confirm-confirm'))
    })
    await waitFor(() => expect(mockDeletePhoto).toHaveBeenCalledWith('p1'))
  })

  it('uploads every picked file sequentially via addPortfolioPhoto', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileNoPhotos } } as never)
    mockUpload.mockResolvedValue({ publicUrl: 'https://cdn/x.jpg', key: 'k' })
    mockAddPhoto.mockResolvedValue({ data: { success: true, data: {} } } as never)

    await act(async () => {
      render(<PortfolioPage />, { wrapper })
    })
    await waitFor(() => expect(screen.getByText('Добавить фото работ')).toBeInTheDocument())

    const input = screen.getByLabelText('Загрузить изображение') as HTMLInputElement
    const files = [
      new File(['a'], 'a.png', { type: 'image/png' }),
      new File(['b'], 'b.png', { type: 'image/png' }),
      new File(['c'], 'c.png', { type: 'image/png' }),
    ]
    await act(async () => {
      fireEvent.change(input, { target: { files } })
    })

    await waitFor(() => expect(mockAddPhoto).toHaveBeenCalledTimes(3))
    // sortOrder is appended after the (zero) existing photos: 1, 2, 3
    expect(mockAddPhoto).toHaveBeenNthCalledWith(1, expect.objectContaining({ sortOrder: 1 }))
    expect(mockAddPhoto).toHaveBeenNthCalledWith(3, expect.objectContaining({ sortOrder: 3 }))
  })
})
