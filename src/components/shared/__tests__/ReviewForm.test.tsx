import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReviewForm } from '../ReviewForm'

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
})
