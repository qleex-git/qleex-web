import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: vi.fn() }))
vi.mock('@/stores/auth', () => ({ useAuthStore: vi.fn() }))
vi.mock('@/components/shared/DeleteAccountDialog', () => ({
  DeleteAccountDialog: ({ trigger }: { trigger: React.ReactNode }) => <>{trigger}</>,
}))
vi.mock('@/components/shared/PendingDeletionBanner', () => ({
  PendingDeletionBanner: ({ user }: { user: { status: string } }) =>
    user.status === 'PENDING_DELETION'
      ? <div data-testid="pending-deletion-banner">Pending deletion</div>
      : null,
}))
vi.mock('@/components/shared/DataExportButton', () => ({
  DataExportButton: () => <button data-testid="data-export-trigger">Скачать данные</button>,
}))

const openPreferencesMock = vi.fn()
vi.mock('@/hooks/useConsent', () => ({
  useConsent: () => ({
    globalState: 'DECIDED' as const,
    functional: true,
    analytics: true,
    analyticsMode: 'FULL' as const,
    marketing: false,
  }),
}))
vi.mock('@/stores/consent-ui', () => ({
  useConsentUiStore: (selector: (state: { openPreferences: () => void }) => unknown) =>
    selector({ openPreferences: openPreferencesMock }),
}))

import PrivacySettingsPage from '../page'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import userEvent from '@testing-library/user-event'

const mockUseRequireAuth = vi.mocked(useRequireAuth)
const mockUseAuthStore = vi.mocked(useAuthStore)

beforeEach(() => vi.clearAllMocks())

// W3 audit-fix: typed escape hatch вместо `as never` (которое полностью отключало typing).
// `unknown as Parameters<...>[0]` точнее сужает intent — мы делаем mock возврата useAuthStore.
// Если sig changes — TS ругнётся на mockReturnValue argument, не silently accept.
type AuthMock = { user: unknown; hydrated: boolean }
function mockAuth(partial: AuthMock): ReturnType<typeof useAuthStore> {
  return partial as unknown as ReturnType<typeof useAuthStore>
}

const activeClient = mockAuth({
  user: { name: 'Иван', role: 'CLIENT', status: 'ACTIVE', phone: '+79991234567' },
  hydrated: true,
})

describe('PrivacySettingsPage', () => {
  it('shows skeleton while auth not hydrated', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue(mockAuth({ user: null, hydrated: false }))

    render(<PrivacySettingsPage />)

    expect(screen.getByTestId('privacy-skeleton')).toBeInTheDocument()
  })

  it('returns null when not authenticated', () => {
    mockUseRequireAuth.mockReturnValue(false)
    mockUseAuthStore.mockReturnValue(mockAuth({ user: null, hydrated: true }))

    const { container } = render(<PrivacySettingsPage />)

    expect(container.innerHTML).toBe('')
  })

  it('renders page title and back link', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue(activeClient)

    render(<PrivacySettingsPage />)

    expect(screen.getByText('Конфиденциальность и данные')).toBeInTheDocument()
    expect(screen.getByText('К профилю')).toBeInTheDocument()
  })

  it('renders DataExportButton in export section', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue(activeClient)

    render(<PrivacySettingsPage />)

    expect(screen.getByTestId('privacy-export-section')).toBeInTheDocument()
    expect(screen.getByTestId('data-export-trigger')).toBeInTheDocument()
  })

  it('renders DeleteAccountDialog trigger when user is ACTIVE', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue(activeClient)

    render(<PrivacySettingsPage />)

    expect(screen.getByTestId('settings-delete-account-trigger')).toBeInTheDocument()
  })

  it('hides DeleteAccountDialog trigger when user is PENDING_DELETION', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue(mockAuth({
      user: { name: 'Иван', role: 'CLIENT', status: 'PENDING_DELETION', phone: '+79991234567' },
      hydrated: true,
    }))

    render(<PrivacySettingsPage />)

    expect(screen.queryByTestId('settings-delete-account-trigger')).not.toBeInTheDocument()
    expect(screen.getByTestId('pending-deletion-banner')).toBeInTheDocument()
  })

  it('renders DPO contact email', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue(activeClient)

    render(<PrivacySettingsPage />)

    const dpo = screen.getByText('privacy@qleex.com')
    expect(dpo).toBeInTheDocument()
    expect(dpo.closest('a')).toHaveAttribute('href', 'mailto:privacy@qleex.com')
  })

  it('renders policy explanation section with retention info', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue(activeClient)

    render(<PrivacySettingsPage />)

    const policySection = screen.getByTestId('privacy-policy-section')
    expect(policySection).toBeInTheDocument()
    // 152-ФЗ упомянут хотя бы один раз на странице (заголовок + retention)
    expect(screen.getAllByText(/152-ФЗ/).length).toBeGreaterThan(0)
  })

  // T20 — closes the "Изменить решение → настройки профиля → Конфиденциальность"
  // promise from /legal/cookies §3. Without this section the cookies-policy
  // sends users on a wild-goose chase.
  describe('cookies management section', () => {
    it('renders cookies section with per-category status', () => {
      mockUseRequireAuth.mockReturnValue(true)
      mockUseAuthStore.mockReturnValue(activeClient)

      render(<PrivacySettingsPage />)

      const section = screen.getByTestId('privacy-cookies-section')
      expect(section).toBeInTheDocument()

      const status = screen.getByTestId('privacy-cookies-status')
      // Per useConsent mock: functional=on, analytics=FULL, marketing=off
      expect(status).toHaveTextContent('Необходимые')
      expect(status).toHaveTextContent('всегда вкл.')
      expect(status).toHaveTextContent('Функциональные')
      expect(status).toHaveTextContent('Статистика')
      expect(status).toHaveTextContent('полная')
      expect(status).toHaveTextContent('Маркетинг')
    })

    it('manage button calls openPreferences (re-opens ConsentBanner)', async () => {
      mockUseRequireAuth.mockReturnValue(true)
      mockUseAuthStore.mockReturnValue(activeClient)

      render(<PrivacySettingsPage />)

      const btn = screen.getByTestId('privacy-cookies-manage-btn')
      expect(btn).toHaveTextContent('Изменить настройки')
      await userEvent.click(btn)

      expect(openPreferencesMock).toHaveBeenCalledTimes(1)
    })

    it('links to /legal/cookies for full details', () => {
      mockUseRequireAuth.mockReturnValue(true)
      mockUseAuthStore.mockReturnValue(activeClient)

      render(<PrivacySettingsPage />)

      const link = screen.getByText('политике cookie')
      expect(link.closest('a')).toHaveAttribute('href', '/legal/cookies')
    })
  })
})
