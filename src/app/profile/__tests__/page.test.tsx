import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: vi.fn() }))
vi.mock('@/stores/auth', () => ({ useAuthStore: vi.fn() }))
// W3 audit-fix: DataExportButton + DeleteAccountDialog больше не используются на /profile
// (вынесены в /settings/privacy). Оставлен только PendingDeletionBanner.
vi.mock('@/components/shared/PendingDeletionBanner', () => ({
  PendingDeletionBanner: ({ user }: { user: { status: string } }) =>
    user.status === 'PENDING_DELETION'
      ? <div data-testid="pending-deletion-banner">Баннер удаления</div>
      : null,
}))

import ProfilePage from '../page'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'

const mockUseRequireAuth = vi.mocked(useRequireAuth)
const mockUseAuthStore = vi.mocked(useAuthStore)

beforeEach(() => vi.clearAllMocks())

describe('ProfilePage', () => {
  it('returns null when not authenticated', () => {
    mockUseRequireAuth.mockReturnValue(false)
    mockUseAuthStore.mockReturnValue({ user: null, logout: vi.fn(), hydrated: true } as never)

    const { container } = render(<ProfilePage />)

    expect(container.innerHTML).toBe('')
  })

  it('displays user name', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({ user: { name: 'Иван', role: 'CLIENT', status: 'ACTIVE', phone: '+79991234567' }, logout: vi.fn(), hydrated: true } as never)

    render(<ProfilePage />)

    expect(screen.getByText('Иван')).toBeInTheDocument()
  })

  it('shows role badge "Клиент" for CLIENT role', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({ user: { name: 'Иван', role: 'CLIENT', status: 'ACTIVE', phone: '+79991234567' }, logout: vi.fn(), hydrated: true } as never)

    render(<ProfilePage />)

    expect(screen.getByText('Клиент')).toBeInTheDocument()
  })

  it('shows "Кабинет мастера" link for MASTER role', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({ user: { name: 'Анна', role: 'MASTER', status: 'ACTIVE' }, logout: vi.fn(), hydrated: true } as never)

    render(<ProfilePage />)

    expect(screen.getByText('Кабинет мастера')).toBeInTheDocument()
  })

  it('renders "Выйти" button', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({ user: { name: 'Иван', role: 'CLIENT', status: 'ACTIVE', phone: '+79991234567' }, logout: vi.fn(), hydrated: true } as never)

    render(<ProfilePage />)

    expect(screen.getByText('Выйти')).toBeInTheDocument()
  })

  it('shows "Данные и удаление аккаунта" link to /settings/privacy when status is ACTIVE', () => {
    // W3 audit-fix: inline DataExportButton + DeleteAccountDialog убраны из profile,
    // теперь они на dedicated /settings/privacy. Profile показывает NavCard-link.
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({ user: { name: 'Иван', role: 'CLIENT', status: 'ACTIVE', phone: '+79991234567' }, logout: vi.fn(), hydrated: true } as never)

    render(<ProfilePage />)

    const link = screen.getByText('Данные и удаление аккаунта').closest('a')
    expect(link).toHaveAttribute('href', '/settings/privacy')
  })

  it('shows pending deletion banner when status is PENDING_DELETION', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({ user: { name: 'Иван', role: 'CLIENT', status: 'PENDING_DELETION', phone: '+79991234567' }, logout: vi.fn(), hydrated: true } as never)

    render(<ProfilePage />)

    expect(screen.getByTestId('pending-deletion-banner')).toBeInTheDocument()
  })

  it('renders "Помощь" link', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({ user: { name: 'Иван', role: 'CLIENT', status: 'ACTIVE', phone: '+79991234567' }, logout: vi.fn(), hydrated: true } as never)

    render(<ProfilePage />)

    expect(screen.getByText('Помощь')).toBeInTheDocument()
  })

  it('renders member since text when createdAt is present', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({
      user: { name: 'Иван', role: 'CLIENT', status: 'ACTIVE', phone: '+79991234567', createdAt: '2025-03-01T00:00:00Z' },
      logout: vi.fn(),
      hydrated: true,
    } as never)

    render(<ProfilePage />)

    expect(screen.getByTestId('member-since')).toBeInTheDocument()
    expect(screen.getByTestId('member-since').textContent).toMatch(/Участник с/)
  })
})
