import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'

const mockPush = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => mockSearchParams,
}))

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: vi.fn() }))

vi.mock('@/hooks/useCards', () => ({
  useBindingStatus: vi.fn(),
}))

import BindReturnPage from '../page'
import { useBindingStatus } from '@/hooks/useCards'

const mockUseBindingStatus = vi.mocked(useBindingStatus)

let mockSearchParams: URLSearchParams

beforeEach(() => {
  vi.clearAllMocks()
  mockSearchParams = new URLSearchParams('intentId=intent-123')
})

describe('BindReturnPage', () => {
  it('shows loading while polling', () => {
    mockUseBindingStatus.mockReturnValue({ data: null } as never)

    render(<BindReturnPage />)

    expect(screen.getByText('Проверяем привязку карты...')).toBeInTheDocument()
    expect(screen.getByText('Это может занять несколько секунд')).toBeInTheDocument()
  })

  it('shows success when completed', () => {
    mockUseBindingStatus.mockReturnValue({ data: { status: 'COMPLETED' } } as never)

    render(<BindReturnPage />)

    expect(screen.getByText('Карта добавлена')).toBeInTheDocument()
    expect(screen.getByText('Перенаправляем...')).toBeInTheDocument()
  })

  it('shows error when failed', () => {
    mockUseBindingStatus.mockReturnValue({ data: { status: 'FAILED' } } as never)

    render(<BindReturnPage />)

    expect(screen.getByText('Не удалось привязать карту')).toBeInTheDocument()
    expect(screen.getByText('Попробуйте ещё раз')).toBeInTheDocument()
    expect(screen.getByText('К картам')).toBeInTheDocument()
  })

  it('shows error when expired', () => {
    mockUseBindingStatus.mockReturnValue({ data: { status: 'EXPIRED' } } as never)

    render(<BindReturnPage />)

    expect(screen.getByText('Не удалось привязать карту')).toBeInTheDocument()
  })

  it('shows invalid link when no intentId', () => {
    mockSearchParams = new URLSearchParams()
    mockUseBindingStatus.mockReturnValue({ data: null } as never)

    render(<BindReturnPage />)

    expect(screen.getByText('Некорректная ссылка')).toBeInTheDocument()
    expect(screen.getByText('К картам')).toBeInTheDocument()
  })

  it('auto-redirects on success after delay', async () => {
    vi.useFakeTimers()
    mockUseBindingStatus.mockReturnValue({ data: { status: 'COMPLETED' } } as never)

    render(<BindReturnPage />)

    await act(async () => {
      vi.advanceTimersByTime(2000)
    })

    expect(mockPush).toHaveBeenCalledWith('/profile/cards')

    vi.useRealTimers()
  })
})
