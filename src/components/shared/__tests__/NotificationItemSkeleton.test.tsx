import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { NotificationItemSkeleton } from '../NotificationItemSkeleton'

describe('NotificationItemSkeleton', () => {
  it('renders with correct data-testid', () => {
    render(<NotificationItemSkeleton />)
    expect(screen.getByTestId('notification-skeleton')).toBeInTheDocument()
  })
})
