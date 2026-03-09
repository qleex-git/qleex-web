import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { NotificationBadge } from '../NotificationBadge'

describe('NotificationBadge', () => {
  it('renders nothing when count is 0', () => {
    const { container } = render(<NotificationBadge count={0} />)
    expect(container.innerHTML).toBe('')
  })

  it('renders count when > 0', () => {
    render(<NotificationBadge count={5} />)
    expect(screen.getByText('5')).toBeInTheDocument()
  })

  it('renders 99+ when count > 99', () => {
    render(<NotificationBadge count={150} />)
    expect(screen.getByText('99+')).toBeInTheDocument()
  })

  it('renders nothing for negative count', () => {
    const { container } = render(<NotificationBadge count={-1} />)
    expect(container.innerHTML).toBe('')
  })
})
