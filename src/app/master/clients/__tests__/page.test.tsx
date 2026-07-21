import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/clients',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => false,
}))
vi.mock('@/lib/focus', () => ({
  restoreFocus: vi.fn(),
}))

// Enable the data-portability umbrella so the import + full-export buttons render; keep every
// other feature flag real (spread the actual module — matches ConnectedAccountsSection's pattern).
vi.mock('@/lib/features', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/features')>()),
  isClientImportEnabled: () => true,
}))

// Step-up is exercised in StepUpModal.test.tsx; here we mock the hook to fire the wrapped
// download immediately (simulating a passed re-auth) and stub the modal to nothing.
vi.mock('@/hooks/useStepUp', () => ({
  useStepUp: () => ({
    modalOpen: false,
    setModalOpen: vi.fn(),
    handlePassed: vi.fn(),
    runWithStepUp: (fn: () => unknown) => { void fn() },
  }),
}))
vi.mock('@/components/auth/StepUpModal', () => ({ StepUpModal: () => null }))

const mockClients = [
  {
    clientId: 'c1',
    name: 'Anna',
    segment: 'LOYAL',
    riskLevel: 'LOW',
    totalVisits: 12,
    totalSpendRubles: 14400,
    avgSpendRubles: 1200,
    tags: [
      { id: 't1', name: 'VIP', color: '#EF4444' },
      { id: 't2', name: 'Аллергик' },
      { id: 't3', name: 'Частый' },
      { id: 't4', name: 'Extra' },
    ],
    internalRating: 4,
    lastVisitAt: '2025-03-12T10:00:00Z',
    overdueByDays: 5,
  },
]

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getMyProfile: vi.fn().mockResolvedValue({ data: { success: true, data: { profileType: 'INDIVIDUAL' } } }),
    exportClients: vi.fn(),
    exportClientsFull: vi.fn().mockResolvedValue({ data: new ArrayBuffer(8) }),
  },
  crmApi: {},
}))

vi.mock('@/hooks/useClientCrm', () => ({
  useInfiniteClients: () => ({
    data: { pages: [{ content: mockClients, totalElements: 1, totalPages: 1, number: 0, size: 20 }] },
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    isLoading: false,
  }),
  useBirthdays: () => ({
    data: [
      { clientId: 'c2', name: 'Олег', birthday: '1990-03-22', daysUntil: 1 },
    ],
  }),
  useTags: () => ({ data: [] }),
  useCreateTag: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateTag: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteTag: () => ({ mutate: vi.fn(), isPending: false }),
}))

import ClientsPage from '../page'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient()
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

describe('ClientsPage', () => {
  it('renders heading', async () => {
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    await waitFor(() => {
      expect(screen.getByText('Клиенты')).toBeInTheDocument()
    })
  })

  it('renders client cards with all fields', async () => {
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    await waitFor(() => {
      expect(screen.getByTestId('client-name')).toHaveTextContent('Anna')
    })
  })

  it('shows tags (top 3 + overflow)', async () => {
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    await waitFor(() => {
      const tags = screen.getAllByTestId('client-tag')
      expect(tags).toHaveLength(3)
      expect(screen.getByTestId('tag-overflow')).toHaveTextContent('+1')
    })
  })

  it('shows segment badge', async () => {
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    await waitFor(() => {
      expect(screen.getByTestId('client-segment')).toHaveTextContent('Постоянный')
    })
  })

  it('shows rating stars', async () => {
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    await waitFor(() => {
      expect(screen.getByTestId('client-rating')).toBeInTheDocument()
    })
  })

  it('shows overdue badge', async () => {
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    await waitFor(() => {
      expect(screen.getByTestId('overdue-badge')).toHaveTextContent('Просрочка 5 дн')
    })
  })

  it('shows birthday widget', async () => {
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    await waitFor(() => {
      expect(screen.getByTestId('birthday-widget')).toHaveTextContent('Дни рождения (1)')
      expect(screen.getByTestId('birthday-widget')).toHaveTextContent('Олег')
    })
  })

  it('has search input', async () => {
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    await waitFor(() => {
      expect(screen.getByTestId('search-input')).toBeInTheDocument()
    })
  })

  it('has segment filters', async () => {
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    await waitFor(() => {
      const filters = screen.getAllByTestId('segment-filter')
      expect(filters.length).toBeGreaterThanOrEqual(5)
    })
  })

  /**
   * Фаза 4 — сегмент-пиллы: `px-4 py-2 text-sm` ≈ 36px, ниже 44px-порога для
   * пальца, и жили в невидимом горизонтальном скроллере (`overflow-x-auto
   * scrollbar-none`) — контролы, уезжающие за правый край без единого признака.
   * Их пять и число фиксировано → перенос по строкам, как у SalonMasterFilterBar.
   */
  it('segment pills carry the 44px coarse-pointer floor', async () => {
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    const filters = await screen.findAllByTestId('segment-filter')
    for (const f of filters) {
      expect(f.className).toContain('[@media(pointer:coarse)]:min-h-11')
    }
  })

  it('segment pills wrap instead of scrolling out of sight', async () => {
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    const bar = (await screen.findAllByTestId('segment-filter'))[0]!.parentElement as HTMLElement
    expect(bar.className).toMatch(/flex-wrap/)
    expect(bar.className).not.toMatch(/overflow-x-auto/)
    expect(bar.className).not.toMatch(/scrollbar-none/)
  })

  it('has sort select', async () => {
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    await waitFor(() => {
      expect(screen.getByTestId('sort-select')).toBeInTheDocument()
    })
  })

  it('has tags manager button', async () => {
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    await waitFor(() => {
      expect(screen.getByTestId('tags-btn')).toBeInTheDocument()
    })
  })

  /** The three export variants live under one «Выгрузить» menu — one action with options. */
  it('offers the full-base exports inside the export menu when data-portability is enabled', async () => {
    const user = userEvent.setup()
    await act(async () => { render(<ClientsPage />, { wrapper }) })

    await user.click(await screen.findByTestId('export-menu-btn'))

    expect(await screen.findByTestId('export-full-btn')).toBeInTheDocument()
    expect(screen.getByTestId('export-full-xlsx-btn')).toBeInTheDocument()
    expect(screen.getByTestId('export-btn')).toBeInTheDocument()
  })

  it('full-base export goes through step-up before fetching unmasked PII', async () => {
    const { mastersApi } = await import('@/lib/api')
    const createUrl = vi.fn(() => 'blob:test')
    const revokeUrl = vi.fn()
    globalThis.URL.createObjectURL = createUrl
    globalThis.URL.revokeObjectURL = revokeUrl
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    const user = userEvent.setup()
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    await user.click(await screen.findByTestId('export-menu-btn'))
    await user.click(await screen.findByTestId('export-full-btn'))

    // runWithStepUp (mocked) fired the wrapped download → the UNMASKED endpoint was called.
    await waitFor(() => {
      expect(mastersApi.exportClientsFull).toHaveBeenCalledTimes(1)
    })
    expect(mastersApi.exportClientsFull).toHaveBeenCalledWith('csv')
    expect(createUrl).toHaveBeenCalled()
    // Released on a LATER tick — revoking it in the same tick as click() cancels a download that
    // click() has only queued. By the time waitFor has yielded, the deferred revoke has run.
    await waitFor(() => expect(revokeUrl).toHaveBeenCalled())
  })

  it('exports the whole base as xlsx with the spreadsheet MIME type', async () => {
    const { mastersApi } = await import('@/lib/api')
    const createUrl = vi.fn((blob: Blob) => `blob:${blob.type}`)
    globalThis.URL.createObjectURL = createUrl as unknown as typeof URL.createObjectURL
    globalThis.URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    const user = userEvent.setup()
    await act(async () => { render(<ClientsPage />, { wrapper }) })
    await user.click(await screen.findByTestId('export-menu-btn'))
    await user.click(await screen.findByTestId('export-full-xlsx-btn'))

    await waitFor(() => expect(mastersApi.exportClientsFull).toHaveBeenCalledWith('xlsx'))
    expect(createUrl.mock.calls[0]?.[0]?.type)
      .toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  })
})
