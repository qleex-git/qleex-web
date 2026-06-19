import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { UserStatusBadge } from '../UserStatusBadge'

describe('UserStatusBadge', () => {
  it('renders the RU label for the account status (not the raw enum)', () => {
    render(<UserStatusBadge status="ACTIVE" />)
    expect(screen.getByText('Активен')).toBeInTheDocument()
    expect(screen.queryByText('ACTIVE')).not.toBeInTheDocument()
  })

  it('renders «Заблокирован» for SUSPENDED', () => {
    render(<UserStatusBadge status="SUSPENDED" />)
    expect(screen.getByText('Заблокирован')).toBeInTheDocument()
  })

  it('adds a master-moderation badge when moderation is not APPROVED', () => {
    render(<UserStatusBadge status="ACTIVE" moderationStatus="BLOCKED" />)
    expect(screen.getByText('Активен')).toBeInTheDocument()
    expect(screen.getByText('Мастер заблокирован')).toBeInTheDocument()
  })

  it('does NOT add a second badge when moderation is APPROVED', () => {
    render(<UserStatusBadge status="ACTIVE" moderationStatus="APPROVED" />)
    expect(screen.getByText('Активен')).toBeInTheDocument()
    expect(screen.queryByText(/Мастер/)).not.toBeInTheDocument()
  })
})
