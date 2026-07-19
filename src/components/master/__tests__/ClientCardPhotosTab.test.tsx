import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

vi.mock('@/hooks/useVisitPhotos', () => ({
  useVisitPhotos: vi.fn(),
  useUploadVisitPhoto: vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false })),
  useDeleteVisitPhoto: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
}))

import { ClientCardPhotosTab } from '../ClientCardPhotosTab'
import { useVisitPhotos, useDeleteVisitPhoto } from '@/hooks/useVisitPhotos'

const mockUseVisitPhotos = vi.mocked(useVisitPhotos)
const mockUseDeleteVisitPhoto = vi.mocked(useDeleteVisitPhoto)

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

  it('deletes a visit photo only after confirming — a single ✕ tap does not delete', () => {
    const mockMutate = vi.fn()
    mockUseDeleteVisitPhoto.mockReturnValue({ mutate: mockMutate, isPending: false } as never)
    mockUseVisitPhotos.mockReturnValue({
      data: [{ id: 'ph1', type: 'BEFORE', photoUrl: 'https://cdn/before.jpg' }],
      isLoading: false,
    } as never)

    render(<ClientCardPhotosTab clientId="c1" bookingId="b1" />)

    // First tap on the ✕ opens the confirmation and does NOT delete.
    fireEvent.click(screen.getByLabelText('Удалить фото'))
    expect(screen.getByTestId('visit-photo-delete-confirm-dialog')).toBeInTheDocument()
    expect(mockMutate).not.toHaveBeenCalled()

    // Only the explicit confirm deletes — with the right client + photo id.
    fireEvent.click(screen.getByTestId('visit-photo-delete-confirm-confirm'))
    expect(mockMutate).toHaveBeenCalledWith(
      { clientId: 'c1', photoId: 'ph1' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })
})
