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
    masterReplyAt: null, createdAt: '2025-06-01T12:00:00Z', photos: [],
  },
]

// Mixed set: one review with a photo, one without — exercises the "С фото" filter.
const mixedReviews = [
  {
    id: 'r1', clientId: 'c1', clientName: 'Иван', rating: 5,
    text: 'Без фото отзыв', serviceName: 'Стрижка', masterReply: null,
    masterReplyAt: null, createdAt: '2025-06-01T12:00:00Z', photos: [],
  },
  {
    id: 'r2', clientId: 'c2', clientName: 'Аня', rating: 4,
    text: 'Отзыв с фото', serviceName: 'Маникюр', masterReply: null,
    masterReplyAt: null, createdAt: '2025-06-02T12:00:00Z',
    photos: [{ id: 'p1', photoUrl: 'https://example.test/p1.jpg', sortOrder: 0 }],
  },
]

// Partial mock — keep every real '@/lib/api' export (MasterReviewCard depends on them) but make the
// dashboard's profile lookup (for the summary masterId) resolve deterministically.
vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    mastersApi: { ...actual.mastersApi, getMyProfile: vi.fn(() => Promise.resolve({ data: { data: { id: 'm1' } } })) },
  }
})

vi.mock('@/hooks/useReviews', () => ({
  useMyReviews: vi.fn(() => ({ data: mockReviews, isLoading: false })),
  useReplyToReview: () => ({ mutate: vi.fn(), isPending: false }),
  useReviewSummary: vi.fn(() => ({ data: undefined })),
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

  it('hides the "С фото" filter when no review has a photo', async () => {
    const { useMyReviews } = await import('@/hooks/useReviews')
    vi.mocked(useMyReviews).mockReturnValue({ data: mockReviews, isLoading: false } as never)

    renderPage()
    expect(screen.queryByRole('button', { name: /С фото/ })).not.toBeInTheDocument()
  })

  it('filters to photo-only reviews when "С фото" is toggled', async () => {
    const userEvent = (await import('@testing-library/user-event')).default
    const user = userEvent.setup()
    const { useMyReviews } = await import('@/hooks/useReviews')
    vi.mocked(useMyReviews).mockReturnValue({ data: mixedReviews, isLoading: false } as never)

    renderPage()
    // Both visible initially; the chip shows the photo count.
    expect(screen.getByText('Без фото отзыв')).toBeInTheDocument()
    expect(screen.getByText('Отзыв с фото')).toBeInTheDocument()
    const chip = screen.getByRole('button', { name: /С фото \(1\)/ })

    await user.click(chip)
    expect(chip).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText('Без фото отзыв')).not.toBeInTheDocument()
    expect(screen.getByText('Отзыв с фото')).toBeInTheDocument()
  })

  it('renders the rating summary header when stats are available', async () => {
    const { useMyReviews, useReviewSummary } = await import('@/hooks/useReviews')
    vi.mocked(useMyReviews).mockReturnValue({ data: mockReviews, isLoading: false } as never)
    vi.mocked(useReviewSummary).mockReturnValue({
      data: {
        averageRating: 4.8, totalCount: 12, replyRate: 0.75, withTextCount: 8,
        distribution: [{ rating: 5, count: 9 }, { rating: 4, count: 2 }, { rating: 3, count: 1 }, { rating: 2, count: 0 }, { rating: 1, count: 0 }],
      },
    } as never)

    renderPage()
    const summary = screen.getByTestId('master-reviews-summary')
    expect(summary).toHaveTextContent('4.8')
    expect(summary).toHaveTextContent('12 отз.')
    expect(summary).toHaveTextContent(/ответили на 75%/i) // replyRate fraction → percent
  })

  it('filters to unanswered reviews via the "Без ответа" chip', async () => {
    const userEvent = (await import('@testing-library/user-event')).default
    const user = userEvent.setup()
    const { useMyReviews } = await import('@/hooks/useReviews')
    vi.mocked(useMyReviews).mockReturnValue({
      data: [
        { ...mockReviews[0], id: 'r1', text: 'Жду ответа', masterReply: null },
        { ...mockReviews[0], id: 'r2', text: 'Уже отвечен', masterReply: 'Спасибо!' },
      ],
      isLoading: false,
    } as never)

    renderPage()
    const chip = screen.getByRole('button', { name: /Без ответа \(1\)/ })
    await user.click(chip)
    expect(screen.getByText('Жду ответа')).toBeInTheDocument()
    expect(screen.queryByText('Уже отвечен')).not.toBeInTheDocument()
  })
})
