import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/admin-api', () => ({
  adminApi: { deleteMasterAvatar: vi.fn() },
  handleStaffError: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
// Heavy child cards aren't under test — stub them so this stays a unit test of the section shell.
vi.mock('@/components/admin/AdminAvatarCard', () => ({ AdminAvatarCard: () => null }))
vi.mock('@/components/admin/AddressVerifyCard', () => ({ AddressVerifyCard: () => null }))
vi.mock('@/components/admin/AdminPortfolioGallery', () => ({ AdminPortfolioGallery: () => null }))
vi.mock('@/lib/master-profile-ui', () => ({ MOD_STATUS_COLORS: {}, usePublicProfileHref: () => '/m/kri' }))

import { MasterProfileAdminSection } from '../MasterProfileAdminSection'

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

describe('MasterProfileAdminSection', () => {
  it('renders the profile summary', () => {
    render(<MasterProfileAdminSection userId="u1" masterId="mp1" profile={blocked as never} canModerate />, { wrapper })
    expect(screen.getByText('Кри')).toBeInTheDocument()
    expect(screen.getByText(/Комментарий модерации/)).toBeInTheDocument()
  })

  it('no longer owns the unblock control (it moved to the shared action menu)', () => {
    render(<MasterProfileAdminSection userId="u1" masterId="mp1" profile={blocked as never} canModerate />, { wrapper })
    expect(screen.queryByText('Разблокировать')).toBeNull()
  })
})
