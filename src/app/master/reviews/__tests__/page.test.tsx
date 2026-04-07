import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/master/reviews',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/useRequireAuth', () => ({
  useRequireAuth: () => true,
}))

const mockReviews = [
  {
    id: 'r1', clientId: 'c1', clientName: 'Иван', rating: 5,
    text: 'Отлично!', serviceName: 'Стрижка', masterReply: null,
    masterReplyAt: null, createdAt: '2025-06-01T12:00:00Z',
  },
]

vi.mock('@/hooks/useReviews', () => ({
  useMyReviews: vi.fn(() => ({ data: mockReviews, isLoading: false })),
  useReplyToReview: () => ({ mutate: vi.fn(), isPending: false }),
}))

import MasterReviewsPage from '../page'

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc },
      React.createElement(MasterReviewsPage)
    )
  )
}

describe('MasterReviewsPage', () => {
  it('renders heading "Отзывы"', () => {
    renderPage()
    expect(screen.getByText('Отзывы')).toBeInTheDocument()
  })

  it('renders empty state when no reviews', async () => {
    const { useMyReviews } = await import('@/hooks/useReviews')
    vi.mocked(useMyReviews).mockReturnValue({ data: [], isLoading: false } as never)

    renderPage()
    expect(screen.getByText('Пока нет отзывов')).toBeInTheDocument()
  })

  it('renders MasterReviewCard for each review', async () => {
    const { useMyReviews } = await import('@/hooks/useReviews')
    vi.mocked(useMyReviews).mockReturnValue({ data: mockReviews, isLoading: false } as never)

    renderPage()
    expect(screen.getByText('Иван')).toBeInTheDocument()
    expect(screen.getByText('Отлично!')).toBeInTheDocument()
  })
})
