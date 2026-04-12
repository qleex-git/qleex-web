import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/hooks/useVisitPhotos', () => ({
  useVisitPhotos: vi.fn(),
  useUploadVisitPhoto: vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false })),
  useDeleteVisitPhoto: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
}))

import { ClientCardPhotosTab } from '../ClientCardPhotosTab'
import { useVisitPhotos } from '@/hooks/useVisitPhotos'

const mockUseVisitPhotos = vi.mocked(useVisitPhotos)

beforeEach(() => vi.clearAllMocks())

describe('ClientCardPhotosTab', () => {
  it('shows "Нет фото визитов" when no bookingId and no photos', () => {
    mockUseVisitPhotos.mockReturnValue({ data: [], isLoading: false } as never)
    render(<ClientCardPhotosTab clientId="c1" />)
    expect(screen.getByText(/Нет фото визитов/i)).toBeInTheDocument()
  })

  it('shows loading skeletons when loading', () => {
    mockUseVisitPhotos.mockReturnValue({ data: undefined, isLoading: true } as never)
    const { container } = render(<ClientCardPhotosTab clientId="c1" bookingId="b1" />)
    expect(container.querySelectorAll('[class*="animate-pulse"]').length).toBeGreaterThan(0)
  })

  it('shows "Выберите конкретный визит" hint when no bookingId', () => {
    mockUseVisitPhotos.mockReturnValue({ data: undefined, isLoading: false } as never)
    render(<ClientCardPhotosTab clientId="c1" />)
    expect(screen.getByText(/Выберите конкретный визит/i)).toBeInTheDocument()
  })
})
