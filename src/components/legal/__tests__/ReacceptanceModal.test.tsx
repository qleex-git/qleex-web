import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('@/lib/api/legal', () => ({
  legalApi: {
    listRequired: vi.fn(),
    listCurrentDocuments: vi.fn(),
    recordAcceptances: vi.fn(),
  },
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn(),
}))
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import { ReacceptanceModal } from '../ReacceptanceModal'
import { legalApi } from '@/lib/api/legal'
import { useAuthStore } from '@/stores/auth'

const mockListRequired = vi.mocked(legalApi.listRequired)
const mockListCurrentDocuments = vi.mocked(legalApi.listCurrentDocuments)
const mockRecordAcceptances = vi.mocked(legalApi.recordAcceptances)
const mockUseAuthStore = vi.mocked(useAuthStore)

const DOCS = [
  { id: 'terms-id', type: 'TERMS', version: 2, locale: 'ru', effectiveAt: '', contentUrl: '/terms', contentHash: 'h' },
  { id: 'privacy-id', type: 'PRIVACY', version: 1, locale: 'ru', effectiveAt: '', contentUrl: '/privacy', contentHash: 'h' },
]

beforeEach(() => {
  vi.clearAllMocks()
})

function setAuth(user: { id: string } | null, accessToken: string | null = user ? 'at' : null) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mockUseAuthStore.mockImplementation(((selector?: (s: any) => unknown) => {
    const state = {
      isAuthenticated: !!user,
      user,
      accessToken,
    }
    return selector ? selector(state) : state
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }) as any)
}

describe('ReacceptanceModal', () => {
  it('does not render when unauthenticated', async () => {
    setAuth(null)
    const { container } = render(<ReacceptanceModal />)
    // No probe should fire
    await waitFor(() => {
      expect(mockListRequired).not.toHaveBeenCalled()
    })
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })

  it('does not probe during F5 bootstrap (user present, AT not yet restored)', async () => {
    // The reload race: optimistic user but no access token while the silent
    // refresh is in flight. Must NOT hit the authed endpoint until the AT lands.
    setAuth({ id: 'u1' }, null)
    render(<ReacceptanceModal />)
    await new Promise((r) => setTimeout(r, 30))
    expect(mockListRequired).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('does not render when required-set is empty', async () => {
    setAuth({ id: 'u1' })
    mockListRequired.mockResolvedValue([])
    render(<ReacceptanceModal />)
    await waitFor(() => expect(mockListRequired).toHaveBeenCalled())
    expect(mockListCurrentDocuments).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('renders modal when required-set is non-empty + lists docs', async () => {
    setAuth({ id: 'u1' })
    mockListRequired.mockResolvedValue(['TERMS', 'PRIVACY'])
    mockListCurrentDocuments.mockResolvedValue(DOCS)
    render(<ReacceptanceModal />)
    await waitFor(() => {
      expect(screen.getByText(/Обновлены условия/i)).toBeInTheDocument()
    })
    expect(screen.getByTestId('reacceptance-check-terms')).toBeInTheDocument()
    expect(screen.getByTestId('reacceptance-check-privacy')).toBeInTheDocument()
  })

  it('Submit stays disabled until all required docs are checked', async () => {
    setAuth({ id: 'u1' })
    mockListRequired.mockResolvedValue(['TERMS', 'PRIVACY'])
    mockListCurrentDocuments.mockResolvedValue(DOCS)
    const user = userEvent.setup({ delay: null })
    render(<ReacceptanceModal />)
    await waitFor(() => expect(screen.getByText(/Обновлены условия/i)).toBeInTheDocument())

    const submit = screen.getByTestId('reacceptance-submit')
    expect(submit).toBeDisabled()

    await user.click(screen.getByTestId('reacceptance-check-terms'))
    expect(submit).toBeDisabled()

    await user.click(screen.getByTestId('reacceptance-check-privacy'))
    expect(submit).toBeEnabled()
  })

  it('calls recordAcceptances and dismisses on Submit', async () => {
    setAuth({ id: 'u1' })
    mockListRequired.mockResolvedValue(['TERMS', 'PRIVACY'])
    mockListCurrentDocuments.mockResolvedValue(DOCS)
    mockRecordAcceptances.mockResolvedValue([])

    const user = userEvent.setup({ delay: null })
    render(<ReacceptanceModal />)
    await waitFor(() => expect(screen.getByText(/Обновлены условия/i)).toBeInTheDocument())

    await user.click(screen.getByTestId('reacceptance-check-terms'))
    await user.click(screen.getByTestId('reacceptance-check-privacy'))
    await user.click(screen.getByTestId('reacceptance-submit'))

    await waitFor(() => {
      expect(mockRecordAcceptances).toHaveBeenCalledWith(
        expect.arrayContaining(['terms-id', 'privacy-id']),
      )
    })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  it('only filters documents whose type is in the required set', async () => {
    setAuth({ id: 'u1' })
    mockListRequired.mockResolvedValue(['TERMS'])
    mockListCurrentDocuments.mockResolvedValue(DOCS) // includes PRIVACY too
    render(<ReacceptanceModal />)

    await waitFor(() => expect(screen.getByText(/Обновлены условия/i)).toBeInTheDocument())
    expect(screen.getByTestId('reacceptance-check-terms')).toBeInTheDocument()
    expect(screen.queryByTestId('reacceptance-check-privacy')).toBeNull()
  })
})
