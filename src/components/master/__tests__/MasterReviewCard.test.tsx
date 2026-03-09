import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Review } from '@/types/api'
import { MasterReviewCard } from '../MasterReviewCard'

vi.mock('@/hooks/useReviews', () => ({
  useReplyToReview: () => ({ mutate: vi.fn(), isPending: false }),
}))

const review: Review = {
  id: 'r1',
  clientId: 'c1',
  clientName: 'Иван',
  rating: 4,
  text: 'Хороший сервис',
  serviceName: 'Стрижка',
  masterReply: undefined,
  masterReplyAt: undefined,
  createdAt: '2025-06-01T12:00:00Z',
}

function renderCard(r: Review = review) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc },
      React.createElement(MasterReviewCard, { review: r })
    )
  )
}

describe('MasterReviewCard', () => {
  it('renders review with rating, client name, and service name', () => {
    renderCard()
    expect(screen.getByText('Иван')).toBeInTheDocument()
    expect(screen.getByText('Стрижка')).toBeInTheDocument()
    expect(screen.getByText('Хороший сервис')).toBeInTheDocument()
  })

  it('renders reply form when no masterReply', () => {
    renderCard()
    expect(screen.getByLabelText('Текст ответа')).toBeInTheDocument()
  })

  it('renders existing reply when masterReply present', () => {
    const withReply: Review = {
      ...review,
      masterReply: 'Спасибо!',
      masterReplyAt: '2025-06-02T10:00:00Z',
    }
    renderCard(withReply)
    expect(screen.getByText('Спасибо!')).toBeInTheDocument()
  })

  it('shows "Ваш ответ" label for existing reply', () => {
    const withReply: Review = {
      ...review,
      masterReply: 'Благодарю',
      masterReplyAt: '2025-06-02T10:00:00Z',
    }
    renderCard(withReply)
    expect(screen.getByText('Ваш ответ')).toBeInTheDocument()
  })

  it('does not show reply form when reply exists', () => {
    const withReply: Review = {
      ...review,
      masterReply: 'Спасибо',
      masterReplyAt: '2025-06-02T10:00:00Z',
    }
    renderCard(withReply)
    expect(screen.queryByLabelText('Текст ответа')).not.toBeInTheDocument()
  })
})
