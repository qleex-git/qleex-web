import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { Review } from '@/types/api'
import { ReviewCard } from '../ReviewCard'

const review: Review = {
  id: 'r1',
  clientId: 'c1',
  clientName: 'Иван Петров',
  rating: 5,
  text: 'Отличный мастер!',
  serviceName: 'Стрижка',
  masterReply: undefined,
  masterReplyAt: undefined,
  createdAt: '2025-06-01T12:00:00Z',
  photos: [],
}

describe('ReviewCard', () => {
  it('renders client name', () => {
    render(<ReviewCard review={review} />)
    expect(screen.getByText('Иван Петров')).toBeInTheDocument()
  })

  it('renders review text', () => {
    render(<ReviewCard review={review} />)
    expect(screen.getByText('Отличный мастер!')).toBeInTheDocument()
  })

  it('renders formatted date', () => {
    render(<ReviewCard review={review} />)
    // Russian locale: "1 июня 2025 г."
    expect(screen.getByText(/1 июня 2025/)).toBeInTheDocument()
  })

  it('renders without text if not provided', () => {
    const noText: Review = { ...review, text: undefined }
    render(<ReviewCard review={noText} />)
    expect(screen.getByText('Иван Петров')).toBeInTheDocument()
    expect(screen.queryByText('Отличный мастер!')).not.toBeInTheDocument()
  })

  it('renders without client name if not provided', () => {
    const anon: Review = { ...review, clientName: undefined }
    render(<ReviewCard review={anon} />)
    expect(screen.queryByText('Иван Петров')).not.toBeInTheDocument()
  })

  it('renders master reply when present', () => {
    const withReply: Review = {
      ...review,
      masterReply: 'Спасибо за отзыв!',
      masterReplyAt: '2025-06-02T10:00:00Z',
    }
    render(<ReviewCard review={withReply} />)
    expect(screen.getByText('Спасибо за отзыв!')).toBeInTheDocument()
  })

  it('renders "Ответ мастера" label', () => {
    const withReply: Review = {
      ...review,
      masterReply: 'Спасибо!',
      masterReplyAt: '2025-06-02T10:00:00Z',
    }
    render(<ReviewCard review={withReply} />)
    expect(screen.getByText('Ответ мастера')).toBeInTheDocument()
  })

  it('does not render reply section when masterReply is null', () => {
    render(<ReviewCard review={review} />)
    expect(screen.queryByText('Ответ мастера')).not.toBeInTheDocument()
  })
})
