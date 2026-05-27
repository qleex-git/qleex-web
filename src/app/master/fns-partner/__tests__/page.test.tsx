import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}))
vi.mock('@/lib/api', () => ({
  mastersApi: {
    fnsStatus: vi.fn(),
    fnsBindIntent: vi.fn(),
    fnsCancelBind: vi.fn(),
  },
}))
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import FnsPartnerPage from '../page'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { mastersApi } from '@/lib/api'

const mockUseRequireAuth = vi.mocked(useRequireAuth)
const mockFnsStatus = vi.mocked(mastersApi.fnsStatus)
const mockFnsBindIntent = vi.mocked(mastersApi.fnsBindIntent)
const mockFnsCancelBind = vi.mocked(mastersApi.fnsCancelBind)

beforeEach(() => {
  vi.clearAllMocks()
  mockUseRequireAuth.mockReturnValue(true)
})

const NOT_BOUND = {
  status: 'NOT_BOUND' as const,
  boundAt: null,
  revokedAt: null,
  grantedPermissions: [],
  lastVerifiedAt: null,
  bindIntentAt: null,
  partnerCertConfigured: false,
}

const PENDING = {
  ...NOT_BOUND,
  status: 'PENDING' as const,
  bindIntentAt: '2026-05-10T12:00:00Z',
}

const BOUND = {
  ...NOT_BOUND,
  status: 'BOUND' as const,
  boundAt: '2026-05-08T10:00:00Z',
  grantedPermissions: ['INCOME_REGISTRATION', 'CANCEL_INCOME'],
}

const INTENT_RESPONSE = {
  data: {
    success: true,
    data: {
      status: 'PENDING' as const,
      partnerName: 'Qleex',
      partnerInn: '7700000001',
      instructions: [
        'Откройте «Мой налог»',
        'Перейдите в Партнёры',
        'Подтвердите Qleex',
      ],
      requestedPermissions: ['INCOME_REGISTRATION', 'CANCEL_INCOME', 'INCOME_LIST', 'INCOME_SUMMARY'],
      expiresAt: '2026-05-17T12:00:00Z',
      ready: false,
    },
  },
}

describe('FnsPartnerPage', () => {
  it('returns null when not authenticated', () => {
    mockUseRequireAuth.mockReturnValue(false)
    const { container } = render(<FnsPartnerPage />)
    expect(container.innerHTML).toBe('')
  })

  it('shows NOT_BOUND status + "Подключить" CTA when fresh', async () => {
    mockFnsStatus.mockResolvedValue({ data: { success: true, data: NOT_BOUND } } as never)
    render(<FnsPartnerPage />)
    await waitFor(() => {
      expect(screen.getByText(/Не подключено/)).toBeInTheDocument()
    })
    expect(screen.getByTestId('fns-start-bind')).toBeInTheDocument()
  })

  it('shows stub-mode disclaimer when partnerCertConfigured = false', async () => {
    mockFnsStatus.mockResolvedValue({ data: { success: true, data: NOT_BOUND } } as never)
    render(<FnsPartnerPage />)
    await waitFor(() => {
      expect(screen.getByText(/в стадии активации/i)).toBeInTheDocument()
    })
  })

  it('clicking "Подключить" calls fnsBindIntent + shows instructions', async () => {
    mockFnsStatus.mockResolvedValueOnce({ data: { success: true, data: NOT_BOUND } } as never)
    mockFnsBindIntent.mockResolvedValue(INTENT_RESPONSE as never)
    mockFnsStatus.mockResolvedValueOnce({ data: { success: true, data: PENDING } } as never)

    const user = userEvent.setup({ delay: null })
    render(<FnsPartnerPage />)
    await waitFor(() => expect(screen.getByTestId('fns-start-bind')).toBeInTheDocument())

    await user.click(screen.getByTestId('fns-start-bind'))

    await waitFor(() => {
      expect(mockFnsBindIntent).toHaveBeenCalled()
      expect(screen.getByText(/Что делать дальше/i)).toBeInTheDocument()
      expect(screen.getByText('Откройте «Мой налог»')).toBeInTheDocument()
    })
  })

  it('shows BOUND status + "Отключить" button', async () => {
    mockFnsStatus.mockResolvedValue({ data: { success: true, data: BOUND } } as never)
    render(<FnsPartnerPage />)
    await waitFor(() => {
      expect(screen.getByText(/Активно/)).toBeInTheDocument()
    })
    expect(screen.getByTestId('fns-cancel-bind')).toBeInTheDocument()
  })

  it('cancelBind requires AlertDialog confirmation + calls API on accept', async () => {
    // Phase A2 — window.confirm replaced by Radix AlertDialog.
    mockFnsStatus.mockResolvedValueOnce({ data: { success: true, data: BOUND } } as never)
    mockFnsCancelBind.mockResolvedValue({ data: { success: true, data: { ...BOUND, status: 'REVOKED' } } } as never)

    const user = userEvent.setup({ delay: null })
    render(<FnsPartnerPage />)
    await waitFor(() => expect(screen.getByTestId('fns-cancel-bind')).toBeInTheDocument())

    // 1st click opens AlertDialog — API NOT yet called.
    await user.click(screen.getByTestId('fns-cancel-bind'))
    expect(mockFnsCancelBind).not.toHaveBeenCalled()
    // Click the confirm button inside the dialog.
    const confirmBtn = await screen.findByTestId('fns-cancel-confirm-confirm')
    await user.click(confirmBtn)
    await waitFor(() => {
      expect(mockFnsCancelBind).toHaveBeenCalled()
    })
  })

  it('handles API error gracefully on initial load', async () => {
    mockFnsStatus.mockRejectedValue({ response: { data: { error: 'boom' } } })
    render(<FnsPartnerPage />)
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument()
    })
  })
})
