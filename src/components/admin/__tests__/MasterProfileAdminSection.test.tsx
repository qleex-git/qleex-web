import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/admin-api', () => ({
  adminApi: { unblockMaster: vi.fn(), deleteMasterAvatar: vi.fn() },
  handleStaffError: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
// Heavy child cards aren't under test — stub them so this stays a unit test of the unblock control.
vi.mock('@/components/admin/AdminAvatarCard', () => ({ AdminAvatarCard: () => null }))
vi.mock('@/components/admin/AddressVerifyCard', () => ({ AddressVerifyCard: () => null }))
vi.mock('@/components/admin/AdminPortfolioGallery', () => ({ AdminPortfolioGallery: () => null }))
vi.mock('@/lib/master-profile-ui', () => ({ MOD_STATUS_COLORS: {}, usePublicProfileHref: () => '/m/kri' }))

import { MasterProfileAdminSection } from '../MasterProfileAdminSection'
import { adminApi } from '@/lib/admin-api'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const blocked = {
  id: 'mp1',
  displayName: 'Кри',
  city: 'Чебоксары',
  slug: 'kri',
  bio: null,
  avatarUrl: null,
  isActive: false,
  moderationStatus: 'BLOCKED',
  moderationReasonCategory: null,
  moderationReasonNote: 'нарушение',
  profileCompleteness: 85,
}

beforeEach(() => vi.clearAllMocks())

describe('MasterProfileAdminSection — unblock', () => {
  it('shows «Разблокировать» for a BLOCKED profile when the actor can moderate', () => {
    render(<MasterProfileAdminSection userId="u1" masterId="mp1" profile={blocked as never} canModerate />, { wrapper })
    expect(screen.getByText('Разблокировать')).toBeInTheDocument()
  })

  it('hides «Разблокировать» when the actor cannot moderate', () => {
    render(<MasterProfileAdminSection userId="u1" masterId="mp1" profile={blocked as never} canModerate={false} />, { wrapper })
    expect(screen.queryByText('Разблокировать')).toBeNull()
  })

  it('hides «Разблокировать» for a non-BLOCKED profile', () => {
    const approved = { ...blocked, moderationStatus: 'APPROVED' }
    render(<MasterProfileAdminSection userId="u1" masterId="mp1" profile={approved as never} canModerate />, { wrapper })
    expect(screen.queryByText('Разблокировать')).toBeNull()
  })

  it('calls unblockMaster with the reason on confirm', async () => {
    vi.mocked(adminApi.unblockMaster).mockResolvedValue({ data: { success: true, data: {} } } as never)
    render(<MasterProfileAdminSection userId="u1" masterId="mp1" profile={blocked as never} canModerate />, { wrapper })
    fireEvent.click(screen.getByText('Разблокировать'))
    fireEvent.change(screen.getByTestId('reason-textarea'), { target: { value: 'апелляция одобрена' } })
    fireEvent.click(screen.getByTestId('reason-confirm-button'))
    await waitFor(() => expect(adminApi.unblockMaster).toHaveBeenCalledWith('mp1', 'апелляция одобрена'))
  })
})
