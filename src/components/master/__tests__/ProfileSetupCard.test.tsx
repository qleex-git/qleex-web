import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { MasterProfile } from '@/types/api'
import { ProfileSetupCard } from '../ProfileSetupCard'

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

const base = {
  id: 'm1', userId: 'u1', displayName: 'Анна', city: 'Москва',
  services: [], schedule: [], portfolio: [], badges: [], reviewCount: 0,
  createdAt: '2025-01-01T00:00:00Z', profileCompleteness: 20,
} as unknown as MasterProfile

const goLive = (extra: Partial<MasterProfile> = {}) =>
  ({ ...base, services: [{}], schedule: [{}], address: 'ул. X, 1', ...extra }) as unknown as MasterProfile

beforeEach(() => vi.clearAllMocks())

describe('ProfileSetupCard', () => {
  it('shows the FIRST-step create card (city + type) when there is no profile', () => {
    render(<ProfileSetupCard profile={null} />)
    expect(screen.getByTestId('profile-setup-create')).toBeInTheDocument()
    expect(screen.getByText(/Создайте профиль/i)).toBeInTheDocument()
    expect(screen.getByText(/Индивидуальный мастер/)).toBeInTheDocument()
    expect(screen.getByText(/Салон/)).toBeInTheDocument()
    expect(screen.getByTestId('profile-setup-create-cta').getAttribute('href')).toMatch(/onboarding/)
  })

  it('shows the progress bar + required checklist while in progress', () => {
    render(<ProfileSetupCard profile={{ ...base, profileCompleteness: 20 }} />)
    expect(screen.getByTestId('profile-setup')).toBeInTheDocument()
    expect(screen.getByTestId('completeness-bar')).toHaveStyle({ width: '20%' })
    expect(screen.getByText(/Обязательно для публикации/)).toBeInTheDocument()
  })

  it('reveals the optional «Усилить профиль» steps on toggle', async () => {
    const user = userEvent.setup()
    render(<ProfileSetupCard profile={goLive({ profileCompleteness: 90 })} />)
    expect(screen.queryByTestId('profile-setup-optional')).not.toBeInTheDocument()
    await user.click(screen.getByTestId('profile-setup-toggle'))
    expect(screen.getByTestId('profile-setup-optional')).toBeInTheDocument()
  })

  it('shows the "submitted for review" confirmation when go-live-ready + PENDING', () => {
    render(<ProfileSetupCard profile={goLive({ profileCompleteness: 90, moderationStatus: 'PENDING' })} />)
    expect(screen.getByText('Профиль на проверке')).toBeInTheDocument()
    expect(screen.getByText(/отправлен на проверку/i)).toBeInTheDocument()
  })

  it('renders nothing when 100% AND go-live-ready', () => {
    const done = goLive({ profileCompleteness: 100, bio: 'b', avatarUrl: 'a', portfolio: [{}] as never })
    const { container } = render(<ProfileSetupCard profile={done} />)
    expect(container.innerHTML).toBe('')
  })

  it('still shows at 100% if NOT go-live-ready (e.g. no address)', () => {
    const noAddr = { ...base, profileCompleteness: 100, services: [{}], schedule: [{}] } as unknown as MasterProfile
    render(<ProfileSetupCard profile={noAddr} />)
    expect(screen.getByTestId('profile-setup')).toBeInTheDocument()
  })
})
