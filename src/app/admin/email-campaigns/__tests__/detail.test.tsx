import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/admin-email-campaigns-api', () => ({
  emailCampaignsApi: {
    get: vi.fn(),
    approve: vi.fn(),
    reject: vi.fn(),
    schedule: vi.fn(),
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    delete: vi.fn(),
    preview: vi.fn(),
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
  useParams: () => ({ id: 'campaign-uuid' }),
}))
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import EmailCampaignDetailPage from '../[id]/page'
import { emailCampaignsApi } from '@/lib/admin-email-campaigns-api'
import { toast } from 'sonner'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const baseDraft = {
  id: 'campaign-uuid',
  title: 'Майская акция',
  subject: '30% скидка',
  bodyHtml: '<p>Hi</p>',
  audienceFilter: '{"roles":["CLIENT"]}',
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

describe('EmailCampaignDetailPage', () => {
  it('shows "Нужен review" badge when DRAFT is not approved', async () => {
    vi.mocked(emailCampaignsApi.get).mockResolvedValue({
      data: { success: true, data: baseDraft },
    } as never)
    render(<EmailCampaignDetailPage />, { wrapper })
    expect(await screen.findByText('Майская акция')).toBeInTheDocument()
    expect(screen.getByText('Нужен review')).toBeInTheDocument()
  })

  it('shows Approve button only when DRAFT and not yet approved', async () => {
    vi.mocked(emailCampaignsApi.get).mockResolvedValue({
      data: { success: true, data: baseDraft },
    } as never)
    render(<EmailCampaignDetailPage />, { wrapper })
    expect(await screen.findByRole('button', { name: /Одобрить/i })).toBeInTheDocument()
  })

  it('hides Schedule button when DRAFT is not approved', async () => {
    vi.mocked(emailCampaignsApi.get).mockResolvedValue({
      data: { success: true, data: baseDraft },
    } as never)
    render(<EmailCampaignDetailPage />, { wrapper })
    await screen.findByText('Майская акция')
    expect(screen.queryByRole('button', { name: /Запланировать/i })).not.toBeInTheDocument()
  })

  it('shows Schedule button when DRAFT is approved', async () => {
    const approved = {
      ...baseDraft,
      approvedByUserId: 'approver-uuid',
      approvedAt: '2026-05-17T11:00:00Z',
    }
    vi.mocked(emailCampaignsApi.get).mockResolvedValue({
      data: { success: true, data: approved },
    } as never)
    render(<EmailCampaignDetailPage />, { wrapper })
    expect(await screen.findByRole('button', { name: /Запланировать/i })).toBeInTheDocument()
  })

  it('surfaces 409 EMAIL_CAMPAIGN_SELF_APPROVAL_FORBIDDEN as a friendly error toast', async () => {
    vi.mocked(emailCampaignsApi.get).mockResolvedValue({
      data: { success: true, data: baseDraft },
    } as never)
    vi.mocked(emailCampaignsApi.approve).mockRejectedValue({
      response: { status: 409, data: { errorCode: 'EMAIL_CAMPAIGN_SELF_APPROVAL_FORBIDDEN' } },
    })

    render(<EmailCampaignDetailPage />, { wrapper })
    await screen.findByText('Майская акция')

    const approveBtn = screen.getByRole('button', { name: /Одобрить/i })
    fireEvent.click(approveBtn)

    // ReasonDialog opens — fill reason and confirm.
    const reasonInput = await screen.findByLabelText('Причина')
    fireEvent.change(reasonInput, { target: { value: 'checklist passed' } })
    const confirmBtn = screen.getByTestId('reason-confirm-button')
    fireEvent.click(confirmBtn)

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Самоодобрение запрещено'))
    })
  })

  it('shows Pause/Cancel but not Schedule when RUNNING', async () => {
    const running = { ...baseDraft, status: 'RUNNING' as const, approvedByUserId: 'a', approvedAt: '2026-05-17T11:00:00Z' }
    vi.mocked(emailCampaignsApi.get).mockResolvedValue({
      data: { success: true, data: running },
    } as never)
    render(<EmailCampaignDetailPage />, { wrapper })
    await screen.findByText('Майская акция')
    expect(screen.getByRole('button', { name: /Пауза/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Отменить/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Запланировать/i })).not.toBeInTheDocument()
  })

  it('shows Resume button when PAUSED', async () => {
    const paused = { ...baseDraft, status: 'PAUSED' as const, approvedByUserId: 'a', approvedAt: '2026-05-17T11:00:00Z' }
    vi.mocked(emailCampaignsApi.get).mockResolvedValue({
      data: { success: true, data: paused },
    } as never)
    render(<EmailCampaignDetailPage />, { wrapper })
    await screen.findByText('Майская акция')
    expect(screen.getByRole('button', { name: /Возобновить/i })).toBeInTheDocument()
  })

  it('hides all action buttons except Preview on COMPLETED', async () => {
    const completed = { ...baseDraft, status: 'COMPLETED' as const, approvedByUserId: 'a', approvedAt: '2026-05-17T11:00:00Z' }
    vi.mocked(emailCampaignsApi.get).mockResolvedValue({
      data: { success: true, data: completed },
    } as never)
    render(<EmailCampaignDetailPage />, { wrapper })
    await screen.findByText('Майская акция')
    expect(screen.getByRole('button', { name: /Preview/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Одобрить/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Запланировать/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Отменить/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Удалить/i })).not.toBeInTheDocument()
  })
})
