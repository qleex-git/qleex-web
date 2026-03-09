import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReviewReplyForm } from '../ReviewReplyForm'

vi.mock('@/hooks/useReviews', () => ({
  useReplyToReview: () => ({ mutate: vi.fn(), isPending: false }),
}))

function renderForm() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc },
      React.createElement(ReviewReplyForm, { reviewId: 'r1' })
    )
  )
}

describe('ReviewReplyForm', () => {
  it('renders textarea and submit button', () => {
    renderForm()
    expect(screen.getByLabelText('Текст ответа')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Ответить/i })).toBeInTheDocument()
  })

  it('submit button disabled when text empty', () => {
    renderForm()
    expect(screen.getByRole('button', { name: /Ответить/i })).toBeDisabled()
  })

  it('shows character count', () => {
    renderForm()
    expect(screen.getByText('0/500')).toBeInTheDocument()
  })

  it('textarea has maxLength 500', () => {
    renderForm()
    expect(screen.getByLabelText('Текст ответа')).toHaveAttribute('maxLength', '500')
  })

  it('shows public reply guidance text', () => {
    renderForm()
    expect(screen.getByText(/Ответ будет опубликован под отзывом/)).toBeInTheDocument()
  })
})
