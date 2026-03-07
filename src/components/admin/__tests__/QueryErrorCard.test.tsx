import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryErrorCard } from '../QueryErrorCard'

describe('QueryErrorCard', () => {
  it('renders default title and message', () => {
    render(<QueryErrorCard />)
    expect(screen.getByText('Ошибка загрузки')).toBeInTheDocument()
    expect(screen.getByText('Не удалось загрузить данные. Попробуйте позже.')).toBeInTheDocument()
  })

  it('renders custom title and message', () => {
    render(<QueryErrorCard title="Custom" message="Oops" />)
    expect(screen.getByText('Custom')).toBeInTheDocument()
    expect(screen.getByText('Oops')).toBeInTheDocument()
  })

  it('renders retry button and calls onRetry', async () => {
    const onRetry = vi.fn()
    render(<QueryErrorCard onRetry={onRetry} />)
    const btn = screen.getByRole('button', { name: 'Повторить' })
    await userEvent.click(btn)
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('hides retry button when onRetry not provided', () => {
    render(<QueryErrorCard />)
    expect(screen.queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument()
  })
})
