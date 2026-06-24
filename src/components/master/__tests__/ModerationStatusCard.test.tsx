import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { MasterProfile } from '@/types/api'
import { ModerationStatusCard } from '../ModerationStatusCard'

const base = {
  id: 'm1',
  userId: 'u1',
  displayName: 'Анна',
  city: 'Москва',
  services: [{ id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true, sortOrder: 0, autoConfirm: false, variants: [], hasIntakeForm: false }],
  schedule: [],
  portfolio: [],
  badges: [],
  reviewCount: 0,
  createdAt: '2025-01-01T00:00:00Z',
} as unknown as MasterProfile

describe('ModerationStatusCard', () => {
  it('renders nothing when APPROVED', () => {
    const { container } = render(<ModerationStatusCard profile={{ ...base, moderationStatus: 'APPROVED' }} />)
    expect(container.innerHTML).toBe('')
  })

  it('renders nothing when status is undefined (moderation off)', () => {
    const { container } = render(<ModerationStatusCard profile={base} />)
    expect(container.innerHTML).toBe('')
  })

  it('shows the review timeline for PENDING and never a share/QR affordance', () => {
    render(<ModerationStatusCard profile={{ ...base, moderationStatus: 'PENDING' }} />)
    expect(screen.getByTestId('moderation-status-pending')).toBeInTheDocument()
    expect(screen.getByText('Профиль на проверке')).toBeInTheDocument()
    // Operational clarity: a master must NOT be told to share a link that 404s.
    expect(screen.queryByText(/Поделиться/i)).not.toBeInTheDocument()
    expect(screen.getByText(/после публикации/i)).toBeInTheDocument()
  })

  it('renders nothing for DRAFT / REJECTED / BLOCKED — only PENDING shows here', () => {
    const draft = render(<ModerationStatusCard profile={{ ...base, moderationStatus: 'DRAFT' }} />)
    expect(draft.container.innerHTML).toBe('')
    const rejected = render(<ModerationStatusCard profile={{ ...base, moderationStatus: 'REJECTED', moderationReasonNote: 'Фото размытое' }} />)
    expect(rejected.container.innerHTML).toBe('')
    const blocked = render(<ModerationStatusCard profile={{ ...base, moderationStatus: 'BLOCKED' }} />)
    expect(blocked.container.innerHTML).toBe('')
  })
})
