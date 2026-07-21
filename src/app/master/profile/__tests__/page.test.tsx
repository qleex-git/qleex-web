import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getMyProfile: vi.fn(),
    updateProfile: vi.fn(),
    createProfile: vi.fn(),
  },
  authApi: {
    deleteAccount: vi.fn(),
    restoreAccount: vi.fn(),
  },
}))

vi.mock('@/lib/revalidate-profile', () => ({
  revalidatePublicProfile: vi.fn(),
}))

vi.mock('@/stores/city', () => ({
  FALLBACK_CITIES: [{ id: 'moscow', slug: 'moscow', name: 'Москва', timezone: 'Europe/Moscow' }],
  getTimezoneByCity: () => 'Europe/Moscow',
  cityLabel: (c: { name: string; region?: string | null }) => c.region ? `${c.name}, ${c.region}` : c.name,
}))

vi.mock('@/hooks/useCities', () => ({
  useCities: () => ({ data: [{ id: 'moscow', slug: 'moscow', name: 'Москва', timezone: 'Europe/Moscow' }], isLoading: false }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn(() => ({ user: { status: 'ACTIVE' }, setUser: vi.fn() })),
}))

vi.mock('@/components/shared/DeleteAccountDialog', () => ({
  DeleteAccountDialog: ({ trigger }: { trigger: React.ReactNode }) => <>{trigger}</>,
}))

vi.mock('@/components/shared/PendingDeletionBanner', () => ({
  PendingDeletionBanner: ({ user }: { user: { status: string } }) =>
    user.status === 'PENDING_DELETION'
      ? <div data-testid="pending-deletion-banner">Баннер удаления</div>
      : null,
}))
vi.mock('@/components/shared/DataExportButton', () => ({
  DataExportButton: () => <button data-testid="data-export-trigger">Скачать мои данные</button>,
}))

import ProfilePage from '../page'
import PrivacyTab from '../privacy/page'
import { mastersApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

const mockGetMyProfile = vi.mocked(mastersApi.getMyProfile)
const mockUseAuthStore = vi.mocked(useAuthStore)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const profileData = {
  id: 'm1',
  userId: 'u1',
  displayName: 'Анна',
  bio: 'Мастер',
  city: 'Москва',
  avatarUrl: null,
  cancellationWindowHours: 24,
  services: [],
  schedule: [],
  portfolio: [],
  active: true,
  averageRating: null,
  reviewCount: 0,
  timezone: 'Europe/Moscow',
  createdAt: '2025-01-01T00:00:00Z',
}

beforeEach(() => vi.clearAllMocks())

describe('Master Profile Page', () => {
  // Note: the "Мой профиль" heading + pending-deletion banner now live in the cabinet layout
  // (master/profile/layout.tsx), and "Удалить аккаунт" moved to the Приватность tab — those are
  // tested with their own surfaces, not this Профиль-tab page.

  it('shows "Сохранить изменения" button in the sticky bar once there are edits', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileData } } as never)

    await act(async () => {
      render(<ProfilePage />, { wrapper })
    })

    // The save bar only appears when the form is dirty — make an edit first.
    const nameInput = await screen.findByDisplayValue('Анна')
    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'Анна Б' } })
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Сохранить изменения/i })).toBeInTheDocument()
    })
  })

  it('preserves existing specialization tags when services have no category (no wipe)', async () => {
    const updateProfile = vi.mocked(mastersApi.updateProfile)
    updateProfile.mockResolvedValue({ data: { data: profileData } } as never)
    mockGetMyProfile.mockResolvedValue({
      data: {
        success: true,
        data: {
          ...profileData,
          address: 'ул. Тверская, д. 1',
          specializationTags: ['haircut', 'coloring'],
          // legacy service with no category → derives no tags
          services: [{ id: 's1', title: 'Стрижка', price: 1000, durationMinutes: 60, active: true, category: null }],
        },
      },
    } as never)

    await act(async () => {
      render(<ProfilePage />, { wrapper })
    })

    const nameInput = await screen.findByDisplayValue('Анна')
    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'Анна Б' } })
    })
    const saveBtn = await screen.findByRole('button', { name: /Сохранить изменения/i })
    await act(async () => {
      fireEvent.click(saveBtn)
    })

    await waitFor(() => expect(updateProfile).toHaveBeenCalled())
    const payload = (updateProfile.mock.calls[0]![0] ?? {}) as { tags?: string[] }
    // The CRITICAL fix: existing tags are NOT wiped to [] just because the
    // master's services lack categories.
    expect(payload.tags).toEqual(['haircut', 'coloring'])
  })

  /**
   * «Шаг записи» moved to /master/schedule (targeted PUT /masters/me/slot-step).
   * What matters HERE is the other half of that move: this form is a FULL
   * REPLACE, so it must simply stop sending the field — omitting it is the
   * documented preserve-on-omit path, and a profile save must not be able to
   * clobber the value the master set on the schedule page.
   */
  it('no longer offers the slot step, and omits it from the full-replace payload', async () => {
    const updateProfile = vi.mocked(mastersApi.updateProfile)
    updateProfile.mockResolvedValue({ data: { data: profileData } } as never)
    mockGetMyProfile.mockResolvedValue({
      data: {
        success: true,
        data: { ...profileData, address: 'ул. Тверская, д. 1', slotStepMinutes: 30 },
      },
    } as never)

    await act(async () => { render(<ProfilePage />, { wrapper }) })

    const nameInput = await screen.findByDisplayValue('Анна')
    expect(screen.queryByRole('radiogroup', { name: 'Шаг записи' })).not.toBeInTheDocument()

    await act(async () => { fireEvent.change(nameInput, { target: { value: 'Анна Б' } }) })
    const saveBtn = await screen.findByRole('button', { name: /Сохранить изменения/i })
    await act(async () => { fireEvent.click(saveBtn) })

    await waitFor(() => expect(updateProfile).toHaveBeenCalled())
    const payload = (updateProfile.mock.calls[0]![0] ?? {}) as { slotStepMinutes?: number }
    expect(payload.slotStepMinutes).toBeUndefined()
    expect('slotStepMinutes' in payload).toBe(false)
  })

  it('displays form fields (displayName, city select, bio)', async () => {
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileData } } as never)

    await act(async () => {
      render(<ProfilePage />, { wrapper })
    })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Анна')).toBeInTheDocument()
    })
    expect(screen.getByDisplayValue('Мастер')).toBeInTheDocument()
  })

  it('shows the "на проверке" banner when moderationStatus is PENDING', async () => {
    mockGetMyProfile.mockResolvedValue({
      data: { success: true, data: { ...profileData, moderationStatus: 'PENDING' } },
    } as never)

    await act(async () => { render(<ProfilePage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByTestId('moderation-banner-pending')).toBeInTheDocument()
    })
    expect(screen.getByText(/Профиль на проверке/i)).toBeInTheDocument()
  })

  it('does NOT render a rejected/blocked banner inline — those are global (MasterModerationAlert in the layout)', async () => {
    mockGetMyProfile.mockResolvedValue({
      data: {
        success: true,
        data: {
          ...profileData,
          moderationStatus: 'BLOCKED',
          moderationReasonCategory: 'CONTACT_INFO_IN_PROFILE',
          moderationReasonNote: 'Контакты в описании',
        },
      },
    } as never)

    await act(async () => { render(<ProfilePage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Анна')).toBeInTheDocument()
    })
    // The page itself no longer renders the rejected/blocked banner — the layout's MasterModerationAlert
    // owns those business-blocking states so they show above every page, not buried in one tab.
    expect(screen.queryByTestId('moderation-banner-rejected')).not.toBeInTheDocument()
    expect(screen.queryByTestId('moderation-banner-blocked')).not.toBeInTheDocument()
  })

  it('renders NO moderation banner when status is APPROVED', async () => {
    mockGetMyProfile.mockResolvedValue({
      data: { success: true, data: { ...profileData, moderationStatus: 'APPROVED' } },
    } as never)

    await act(async () => { render(<ProfilePage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Анна')).toBeInTheDocument()
    })
    expect(screen.queryByTestId('moderation-banner-pending')).not.toBeInTheDocument()
    expect(screen.queryByTestId('moderation-banner-rejected')).not.toBeInTheDocument()
    expect(screen.queryByTestId('moderation-banner-blocked')).not.toBeInTheDocument()
  })

  it('prefills displayName with the registration name when no profile exists yet', async () => {
    // New master opening the edit page before creating a profile: the name field must carry over
    // the registration name (shown in the sidebar), not start empty.
    mockUseAuthStore.mockReturnValue({ user: { status: 'ACTIVE', name: 'Иван Петров' }, setUser: vi.fn() } as never)
    mockGetMyProfile.mockRejectedValue(new Error('404'))

    await act(async () => { render(<ProfilePage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Иван Петров')).toBeInTheDocument()
    })
  })

})

describe('Master Privacy tab', () => {
  it('shows "Удалить аккаунт" button when user status is ACTIVE', async () => {
    mockUseAuthStore.mockReturnValue({ user: { status: 'ACTIVE' }, setUser: vi.fn() } as never)
    mockGetMyProfile.mockResolvedValue({ data: { success: true, data: profileData } } as never)

    await act(async () => { render(<PrivacyTab />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByTestId('delete-account-trigger')).toBeInTheDocument()
    })
  })
})
