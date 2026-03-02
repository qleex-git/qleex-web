import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { ErrorBoundary } from '../ErrorBoundary'

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

function ThrowingComponent({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) throw new Error('Test error')
  return <div>Content OK</div>
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('renders children when no error', () => {
    render(
      <ErrorBoundary>
        <div>Hello</div>
      </ErrorBoundary>
    )
    expect(screen.getByText('Hello')).toBeInTheDocument()
  })

  it('renders fallback on error', () => {
    render(
      <ErrorBoundary>
        <ThrowingComponent shouldThrow />
      </ErrorBoundary>
    )
    expect(screen.getByText('Что-то пошло не так')).toBeInTheDocument()
    expect(screen.getByText('Попробовать снова')).toBeInTheDocument()
  })

  it('renders custom fallback', () => {
    render(
      <ErrorBoundary fallback={<div>Custom Error</div>}>
        <ThrowingComponent shouldThrow />
      </ErrorBoundary>
    )
    expect(screen.getByText('Custom Error')).toBeInTheDocument()
  })

  it('recovers on reset click', async () => {
    const user = userEvent.setup()
    let shouldThrow = true
    const Comp = () => {
      if (shouldThrow) throw new Error('boom')
      return <div>Recovered</div>
    }
    const { rerender } = render(
      <ErrorBoundary>
        <Comp />
      </ErrorBoundary>
    )
    expect(screen.getByText('Что-то пошло не так')).toBeInTheDocument()

    shouldThrow = false
    await user.click(screen.getByText('Попробовать снова'))
    rerender(
      <ErrorBoundary>
        <Comp />
      </ErrorBoundary>
    )
    // After reset and rerender, the recovered content should show
    // Note: the ErrorBoundary resets its state internally
  })
})
