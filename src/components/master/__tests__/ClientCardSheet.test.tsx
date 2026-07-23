import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))

// Feature flags — overridable per test; default OFF mirrors production.
vi.mock('@/lib/features', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/features')>()
  return { ...actual, isPairChatEnabled: vi.fn(() => false), isPackageIssueEnabled: vi.fn(() => false) }
})
// Stub the pair-chat sheet so the gating test needn't wire useChat/network.
vi.mock('@/components/shared/PairChatSheet', () => ({
  PairChatSheet: ({ open }: { open: boolean }) => (open ? <div data-testid="pair-chat-sheet-stub" /> : null),
}))
// Tier 2 #8 — manual package issue hooks (default: one active package available).
vi.mock('@/hooks/usePackageIssue', () => ({
  useMyMasterPackages: () => ({ data: [{ id: 'p1', name: '5 маникюров', sessionsTotal: 5, active: true }] }),
  useIssuePackage: () => ({ mutate: vi.fn(), isPending: false }),
}))
import { isPairChatEnabled, isPackageIssueEnabled } from '@/lib/features'

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => false,
}))
vi.mock('@/lib/focus', () => ({
  restoreFocus: vi.fn(),
}))

import type { MasterClient } from '@/types/api'

const mockClient: MasterClient = {
  clientId: 'c1',
  name: 'Анна Иванова',
  segment: 'LOYAL' as const,
  riskLevel: 'MEDIUM' as const,
  totalVisits: 12,
  totalSpendRubles: 14400,
  avgSpendRubles: 1200,
  avgVisitIntervalDays: 28,
  predictedNextVisit: '2025-07-01',
  lastVisitAt: '2025-06-01T10:00:00Z',
  tags: [{ id: 't1', name: 'VIP', color: '#EF4444' }],
  internalRating: 4,
  birthday: '1990-06-03',
  referralSource: 'Instagram',
  note: 'Prefers short hair',
  noteExcerpt: 'Prefers short hair',
  alert: undefined,
  smartLabels: [],
  hasFormula: false,
}

// feature #1 «Депозит по риску» reliability signal — mutable per test (mirrors the ClientPicker
// test's lookupData pattern). null = feature off / not-this-master's-client → no badge.
let reliabilityData: { reliabilityRisk: 'LOW' | 'MEDIUM' | 'HIGH'; noShowCount: number; lateCancelCount: number; recommendedDepositPercent: number } | null = null

vi.mock('@/hooks/useClientCrm', () => ({
  useClientNote: () => ({
    data: { clientId: 'c1', note: 'Prefers short hair', alert: null, tags: [{ id: 't1', name: 'VIP', color: '#EF4444' }], birthday: '1990-06-03', internalRating: 4, referralSource: 'Instagram', updatedAt: '2025-06-01T10:00:00Z' },
  }),
  useUpsertClientNote: () => ({ mutate: vi.fn(), isPending: false }),
  useTags: () => ({ data: [{ id: 't1', name: 'VIP', color: '#EF4444' }, { id: 't2', name: 'Аллергик', color: '#F59E0B' }] }),
  useAssignTag: () => ({ mutate: vi.fn(), isPending: false }),
  useRemoveTag: () => ({ mutate: vi.fn(), isPending: false }),
  useClientReliability: () => ({ data: reliabilityData }),
  useBlockedClients: () => ({ data: [], isLoading: false, isError: false }),
  useBlockClient: () => ({ mutate: vi.fn(), isPending: false }),
  useUnblockClient: () => ({ mutate: vi.fn(), isPending: false }),
}))

beforeEach(() => { reliabilityData = null })

import { ClientCardSheet } from '../ClientCardSheet'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient()
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

describe('ClientCardSheet', () => {
  it('renders name and segment badge', () => {
    render(
      <ClientCardSheet clientId="c1" open={true} onOpenChange={vi.fn()} client={mockClient} />,
      { wrapper },
    )
    expect(screen.getByTestId('client-card-name')).toHaveTextContent('Анна Иванова')
    expect(screen.getByTestId('client-card-segment')).toHaveTextContent('Постоянный')
  })

  it('renders risk badge', () => {
    render(
      <ClientCardSheet clientId="c1" open={true} onOpenChange={vi.fn()} client={mockClient} />,
      { wrapper },
    )
    expect(screen.getByTestId('client-card-risk')).toBeInTheDocument()
  })

  it('renders the deposit-risk reliability badge for a HIGH-risk client (#1)', () => {
    reliabilityData = { reliabilityRisk: 'HIGH', noShowCount: 2, lateCancelCount: 1, recommendedDepositPercent: 50 }
    render(
      <ClientCardSheet clientId="c1" open={true} onOpenChange={vi.fn()} client={mockClient} />,
      { wrapper },
    )
    expect(screen.getByTestId('client-card-reliability'))
      .toHaveTextContent(/Высокий риск неявки.*неявок: 2.*отмен: 1.*депозит 50%/)
  })

  it('renders the reliability badge for a MEDIUM-risk client (amber branch, отмен hidden at 0)', () => {
    reliabilityData = { reliabilityRisk: 'MEDIUM', noShowCount: 1, lateCancelCount: 0, recommendedDepositPercent: 20 }
    render(
      <ClientCardSheet clientId="c1" open={true} onOpenChange={vi.fn()} client={mockClient} />,
      { wrapper },
    )
    const badge = screen.getByTestId('client-card-reliability')
    expect(badge).toHaveTextContent(/Средний риск неявки.*неявок: 1.*депозит 20%/)
    expect(badge).not.toHaveTextContent(/отмен/) // lateCancelCount 0 → отмен segment omitted
  })

  it('hides the reliability badge for a LOW-risk client (or when the feature is off → null)', () => {
    reliabilityData = { reliabilityRisk: 'LOW', noShowCount: 0, lateCancelCount: 0, recommendedDepositPercent: 0 }
    render(
      <ClientCardSheet clientId="c1" open={true} onOpenChange={vi.fn()} client={mockClient} />,
      { wrapper },
    )
    expect(screen.queryByTestId('client-card-reliability')).not.toBeInTheDocument()
  })

  it('hides «Записать» when onBook is absent, fires it with the client when present (C1)', async () => {
    const userEvent = (await import('@testing-library/user-event')).default
    const onBook = vi.fn()
    const { rerender } = render(
      <ClientCardSheet clientId="c1" open={true} onOpenChange={vi.fn()} client={mockClient} />,
      { wrapper },
    )
    expect(screen.queryByTestId('client-card-book')).not.toBeInTheDocument()

    rerender(<ClientCardSheet clientId="c1" open={true} onOpenChange={vi.fn()} client={mockClient} onBook={onBook} />)
    await userEvent.setup().click(screen.getByTestId('client-card-book'))
    expect(onBook).toHaveBeenCalledWith(mockClient)
  })

  it('renders tabs', () => {
    render(
      <ClientCardSheet clientId="c1" open={true} onOpenChange={vi.fn()} client={mockClient} />,
      { wrapper },
    )
    expect(screen.getByRole('tablist')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Обзор' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Заметки' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Визиты' })).toBeInTheDocument()
  })

  it('renders referral source', () => {
    render(
      <ClientCardSheet clientId="c1" open={true} onOpenChange={vi.fn()} client={mockClient} />,
      { wrapper },
    )
    expect(screen.getByTestId('client-card-referral')).toHaveTextContent('Instagram')
  })

  it('renders star rating', () => {
    render(
      <ClientCardSheet clientId="c1" open={true} onOpenChange={vi.fn()} client={mockClient} />,
      { wrapper },
    )
    const ratings = screen.getAllByTestId('star-rating-input')
    expect(ratings.length).toBeGreaterThanOrEqual(1)
  })

  it('returns null when closed', () => {
    const { container } = render(
      <ClientCardSheet clientId="c1" open={false} onOpenChange={vi.fn()} />,
      { wrapper },
    )
    expect(container.querySelector('[data-testid="client-card-name"]')).not.toBeInTheDocument()
  })
})

describe('ClientCardSheet — «Написать» (pair-chat)', () => {
  const flag = vi.mocked(isPairChatEnabled)

  it('hides the «Написать» button when the flag is OFF', () => {
    flag.mockReturnValue(false)
    render(
      <ClientCardSheet clientId="c1" open={true} onOpenChange={vi.fn()} client={mockClient} />,
      { wrapper },
    )
    expect(screen.queryByTestId('client-card-write')).not.toBeInTheDocument()
  })

  it('shows «Написать» when the flag is ON and opens the pair-chat sheet on click', () => {
    flag.mockReturnValue(true)
    render(
      <ClientCardSheet clientId="c1" open={true} onOpenChange={vi.fn()} client={mockClient} />,
      { wrapper },
    )
    const btn = screen.getByTestId('client-card-write')
    expect(btn).toBeInTheDocument()
    expect(screen.queryByTestId('pair-chat-sheet-stub')).not.toBeInTheDocument()
    fireEvent.click(btn)
    expect(screen.getByTestId('pair-chat-sheet-stub')).toBeInTheDocument()
  })
})

describe('ClientCardSheet — Выдать абонемент (#8)', () => {
  const flag = vi.mocked(isPackageIssueEnabled)

  it('hides the issue section when the flag is OFF', () => {
    flag.mockReturnValue(false)
    render(<ClientCardSheet clientId="c1" open={true} onOpenChange={vi.fn()} client={mockClient} />, { wrapper })
    expect(screen.queryByTestId('client-card-issue-package')).not.toBeInTheDocument()
  })

  it('shows the package picker when the flag is ON and the master has active packages', () => {
    flag.mockReturnValue(true)
    render(<ClientCardSheet clientId="c1" open={true} onOpenChange={vi.fn()} client={mockClient} />, { wrapper })
    expect(screen.getByTestId('client-card-issue-package')).toBeInTheDocument()
    expect(screen.getByTestId('issue-package-select')).toBeInTheDocument()
    expect(screen.getByTestId('issue-package-btn')).toBeInTheDocument()
  })
})
