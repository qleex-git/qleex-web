import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/admin-email-campaigns-api', () => ({
  emailCampaignsApi: {
    list: vi.fn(),
  },
}))
vi.mock('@/lib/admin-api', () => ({
  handleStaffError: vi.fn(),
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector?: (s: unknown) => unknown) => {
    const state = { user: { id: 'actor-id', role: 'ADMIN' } }
    return selector ? selector(state) : state
  },
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

import AdminEmailCampaignsPage from '../page'
import { emailCampaignsApi } from '@/lib/admin-email-campaigns-api'

const mockList = vi.mocked(emailCampaignsApi.list)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const draftCampaign = {
  id: 'c1-aaaa-bbbb-cccc',
  title: 'Майская акция',
  subject: '30% off',
  bodyHtml: '<p>Hi</p>',
  audienceFilter: '{}',
  status: 'DRAFT' as const,
  scheduledAt: null,
  startedAt: null,
  completedAt: null,
  audienceSize: 0,
  deliveredCount: 0,
  bounceCount: 0,
  complaintCount: 0,
  createdByEmail: 'admin@qleex.com',
  createdByRole: 'ADMIN',
  approvedByUserId: null,
  approvedAt: null,
  reviewNotes: null,
  createdAt: '2026-05-17T10:00:00Z',
  updatedAt: '2026-05-17T10:00:00Z',
}

beforeEach(() => vi.clearAllMocks())

describe('AdminEmailCampaignsPage', () => {
  it('shows heading', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminEmailCampaignsPage />, { wrapper })
    expect(await screen.findByText('Email-рассылки')).toBeInTheDocument()
  })

  it('renders campaign list when data loads', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [draftCampaign] } } as never)
    render(<AdminEmailCampaignsPage />, { wrapper })
    // DataSurface renders both mobile-card AND desktop-table — both have
    // the title text, so multiple matches are expected.
    await waitFor(() => {
      expect(screen.getAllByText('Майская акция').length).toBeGreaterThan(0)
    })
    expect(screen.getAllByText('Черновик').length).toBeGreaterThan(0)
  })

  it('shows "Модуль выключен" when backend returns 404 (flag OFF)', async () => {
    mockList.mockRejectedValue({ response: { status: 404 } })
    render(<AdminEmailCampaignsPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Модуль выключен')).toBeInTheDocument()
    })
  })

  it('filter buttons switch status filter on click', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminEmailCampaignsPage />, { wrapper })
    const draftFilter = await screen.findByRole('tab', { name: 'Черновики' })
    fireEvent.click(draftFilter)
    await waitFor(() => {
      expect(mockList).toHaveBeenLastCalledWith({ status: 'DRAFT' })
    })
  })

})
