import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

import { ProfileCompleteness } from '../ProfileCompleteness'
import { track } from '@/lib/analytics'
import type { MasterProfile } from '@/types/api'

const mockTrack = vi.mocked(track)

const fullProfile: MasterProfile = {
  id: 'm1',
  userId: 'u1',
  addressVerification: 'VERIFIED',
  address: 'ул. Тверская, д. 1',
  displayName: 'Анна',
  bio: 'Мастер маникюра',
  avatarUrl: 'https://example.com/avatar.jpg',
  city: 'Москва',
  active: true,
  cancellationWindowHours: 24,
  timezone: 'Europe/Moscow',
  services: [{ id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true, sortOrder: 0, autoConfirm: false, variants: [], hasIntakeForm: false }],
  schedule: [{ id: 'sc1', dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '18:00' }],
  portfolio: [{ id: 'p1', url: 'https://example.com/photo.jpg', sortOrder: 0, moderationStatus: 'APPROVED' }],
  averageRating: undefined,
  reviewCount: 0,
  createdAt: '2025-01-01T00:00:00Z',
  badges: [],
  profileCompleteness: 60,
  bufferMinutes: 0,
  onVacation: false,
  favoritesCount: 0, profileType: 'INDIVIDUAL',
  minAdvanceMinutes: 60,
  maxAdvanceDays: 60,
  precisionLevel: 'NONE',
  innMasked: '',
  innVerified: false,
  taxStatus: 'NOT_SET',
}

const emptyProfile: MasterProfile = {
  ...fullProfile,
  bio: undefined,
  avatarUrl: undefined,
  services: [],
  schedule: [],
  portfolio: [],
}

beforeEach(() => vi.clearAllMocks())

describe('ProfileCompleteness', () => {
  it('renders nothing when completeness is 100', () => {
    const { container } = render(<ProfileCompleteness completeness={100} profile={fullProfile} />)
    expect(container.innerHTML).toBe('')
  })

  it('renders progress bar at correct percentage', () => {
    render(<ProfileCompleteness completeness={55} profile={emptyProfile} />)
    const bar = screen.getByTestId('completeness-bar')
    expect(bar.style.width).toBe('55%')
  })

  it('shows a go-live steps headline while not bookable', () => {
    // emptyProfile has no services/schedule/address → not go-live-ready, so the
    // headline names the outcome (steps to taking bookings) rather than a milestone.
    render(<ProfileCompleteness completeness={20} profile={emptyProfile} />)
    expect(screen.getByText(/до приёма записей/i)).toBeInTheDocument()
  })

  it('keeps guiding a 100%-strength profile that is not go-live-ready (no address)', () => {
    // 100% strength but no street address → still rendered (the % excludes address).
    const noAddress = { ...fullProfile, address: undefined }
    const { container } = render(<ProfileCompleteness completeness={100} profile={noAddress} />)
    expect(container.innerHTML).not.toBe('')
  })

  it('highlights highest-priority next action CTA', () => {
    render(<ProfileCompleteness completeness={20} profile={emptyProfile} />)
    // Services are highest priority missing item
    expect(screen.getByTestId('completeness-cta')).toHaveTextContent('Добавить услуги')
  })

  it('CTA links to correct page', () => {
    render(<ProfileCompleteness completeness={20} profile={emptyProfile} />)
    const link = screen.getByTestId('completeness-cta').closest('a')
    expect(link).toHaveAttribute('href', '/master/services')
  })

  it('shows checklist when expanded', () => {
    render(<ProfileCompleteness completeness={55} profile={emptyProfile} />)
    expect(screen.queryByTestId('completeness-checklist')).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId('completeness-toggle'))

    expect(screen.getByTestId('completeness-checklist')).toBeInTheDocument()
  })

  it('tracks onboarding_checklist_viewed on mount', () => {
    render(<ProfileCompleteness completeness={55} profile={emptyProfile} source="dashboard" />)
    expect(mockTrack).toHaveBeenCalledWith('onboarding_checklist_viewed', {
      source: 'dashboard',
      completeness: 55,
    })
  })

  it('tracks onboarding_step_clicked on CTA click', () => {
    render(<ProfileCompleteness completeness={20} profile={emptyProfile} source="dashboard" />)
    const link = screen.getByTestId('completeness-cta').closest('a')!
    fireEvent.click(link)
    expect(mockTrack).toHaveBeenCalledWith('onboarding_step_clicked', {
      source: 'dashboard',
      step: 'services',
      completeness: 20,
    })
  })
})
