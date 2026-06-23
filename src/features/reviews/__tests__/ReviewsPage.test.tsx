import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ReviewsPage } from '../ReviewsPage'
import { isPublicReviewsEnabled } from '@/lib/features'
import { useReviewShowcase } from '@/hooks/useReviews'

vi.mock('@/lib/features', () => ({ isPublicReviewsEnabled: vi.fn(() => false) }))
vi.mock('@/hooks/useReviews', () => ({ useReviewShowcase: vi.fn(() => ({ data: undefined })) }))

describe('ReviewsPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows NO fabricated reviews/stats when the flag is off (hero + CTA only)', () => {
    vi.mocked(isPublicReviewsEnabled).mockReturnValue(false)
    vi.mocked(useReviewShowcase).mockReturnValue({ data: undefined } as never)

    render(<ReviewsPage />)

    // Hero + CTA still render.
    expect(screen.getByText(/Отзывы наших/)).toBeInTheDocument()
    expect(screen.getByText('Найти мастера')).toBeInTheDocument()
    // No stats, no testimonial section, and crucially none of the old fabricated copy.
    expect(screen.queryByText('Средняя оценка')).not.toBeInTheDocument()
    expect(screen.queryByText('Избранные отзывы клиентов')).not.toBeInTheDocument()
    expect(screen.queryByText(/Записалась за 30 секунд/)).not.toBeInTheDocument()
  })

  it('renders real moderated reviews + real stats when the flag is on', () => {
    vi.mocked(isPublicReviewsEnabled).mockReturnValue(true)
    vi.mocked(useReviewShowcase).mockReturnValue({
      data: {
        stats: { averageRating: 4.8, totalReviews: 120, mastersCount: 30 },
        reviews: [{
          id: 'r1', clientName: 'Анна И.', rating: 5, text: 'Отличный мастер!',
          serviceName: 'Маникюр', masterName: 'Мария', masterSlug: 'maria', photos: [],
          createdAt: '2026-03-01T10:00:00Z',
        }],
      },
    } as never)

    render(<ReviewsPage />)

    expect(screen.getByText('Избранные отзывы клиентов')).toBeInTheDocument()
    expect(screen.getByText(/Отличный мастер!/)).toBeInTheDocument()
    expect(screen.getByText('Анна И.')).toBeInTheDocument()       // masked name from the BE
    expect(screen.getByText('Средняя оценка')).toBeInTheDocument()
    expect(screen.getByText('4.8')).toBeInTheDocument()
    expect(screen.getByText('120')).toBeInTheDocument()
    // links to the real master
    expect(screen.getByRole('link', { name: 'Мария' })).toHaveAttribute('href', '/m/maria')
  })

  it('stays on hero+CTA when the flag is on but there is no review volume yet', () => {
    vi.mocked(isPublicReviewsEnabled).mockReturnValue(true)
    vi.mocked(useReviewShowcase).mockReturnValue({
      data: { stats: { averageRating: null, totalReviews: 0, mastersCount: 0 }, reviews: [] },
    } as never)

    render(<ReviewsPage />)

    expect(screen.queryByText('Средняя оценка')).not.toBeInTheDocument()
    expect(screen.queryByText('Избранные отзывы клиентов')).not.toBeInTheDocument()
    expect(screen.getByText('Найти мастера')).toBeInTheDocument()
  })
})
