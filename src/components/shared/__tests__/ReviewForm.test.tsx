import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReviewForm } from '../ReviewForm'

const mockHapticSuccess = vi.fn()
vi.mock('@/lib/haptics', () => ({
  hapticSuccess: (...args: unknown[]) => mockHapticSuccess(...args),
  hapticTap: vi.fn(),
  hapticError: vi.fn(),
  hapticSelection: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  reviewsApi: {
    create: vi.fn().mockResolvedValue({ data: { success: true, data: {} } }),
  },
}))

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

describe('ReviewForm', () => {
  beforeEach(() => {
    mockHapticSuccess.mockClear()
  })

  it('renders rating label and submit button', () => {
    render(<ReviewForm bookingId="b1" onSuccess={vi.fn()} />, { wrapper })
    expect(screen.getByText('Оценка')).toBeInTheDocument()
    expect(screen.getByText('Отправить отзыв')).toBeInTheDocument()
  })

  it('submit button is disabled when no rating selected', () => {
    render(<ReviewForm bookingId="b1" onSuccess={vi.fn()} />, { wrapper })
    const btn = screen.getByText('Отправить отзыв')
    expect(btn).toBeDisabled()
  })

  it('renders textarea placeholder', () => {
    render(<ReviewForm bookingId="b1" onSuccess={vi.fn()} />, { wrapper })
    expect(screen.getByPlaceholderText('Расскажите о визите')).toBeInTheDocument()
  })

  it('calls hapticSuccess on successful submission', async () => {
    const user = userEvent.setup()
    const onSuccess = vi.fn()
    render(<ReviewForm bookingId="b1" onSuccess={onSuccess} />, { wrapper })

    // Stars are role="radio", click the 5th one
    const stars = screen.getAllByRole('radio')
    // Wave 11a — ReviewForm renders 5 rating stars; index 4 = 5th star.
    await user.click(stars[4]!)

    await user.click(screen.getByText('Отправить отзыв'))

    await waitFor(() => {
      expect(mockHapticSuccess).toHaveBeenCalledOnce()
    })
  })
})
