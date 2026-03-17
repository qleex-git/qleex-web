import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/admin-api', () => ({
  adminApi: {
    getPayoutSettings: vi.fn(),
    verifyPayoutSettings: vi.fn(),
    rejectPayoutSettings: vi.fn(),
  },
  handleStaffError: vi.fn(),
}))

import { PayoutSettingsSection } from '../PayoutSettingsSection'
import { adminApi } from '@/lib/admin-api'

const mockGetSettings = vi.mocked(adminApi.getPayoutSettings)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const settings = {
  method: 'CARD' as const,
  maskedCard: '**** 5678',
  maskedAccount: null,
  maskedPhone: null,
  maskedInn: null,
  bik: null,
  isSelfEmployed: false,
  verificationStatus: 'PENDING_REVIEW' as const,
  verifiedAt: null,
  verificationError: null,
}

beforeEach(() => vi.clearAllMocks())

describe('PayoutSettingsSection', () => {
  it('renders settings data', async () => {
    mockGetSettings.mockResolvedValue({ data: { success: true, data: settings } } as never)
    render(<PayoutSettingsSection masterId="m1" actorRole="SUPER_ADMIN" />, { wrapper })
    await waitFor(() => {
      // "Карта" appears twice: method label + row label for maskedCard
      expect(screen.getAllByText('Карта')).toHaveLength(2)
      expect(screen.getByText('**** 5678')).toBeInTheDocument()
      expect(screen.getByText('На проверке')).toBeInTheDocument()
    })
  })

  it('shows loading skeleton', () => {
    mockGetSettings.mockReturnValue(new Promise(() => {}) as never)
    render(<PayoutSettingsSection masterId="m1" actorRole="SUPER_ADMIN" />, { wrapper })
    expect(screen.getByTestId('payout-settings-section')).toBeInTheDocument()
    expect(screen.getByText('Настройки выплат')).toBeInTheDocument()
  })

  it('shows error state with retry', async () => {
    mockGetSettings.mockRejectedValue(new Error('fail'))
    render(<PayoutSettingsSection masterId="m1" actorRole="SUPER_ADMIN" />, { wrapper })
    // Component uses retry: 1, so we need longer timeout for the retry to complete
    await waitFor(() => {
      expect(screen.getByText('Не удалось загрузить настройки выплат')).toBeInTheDocument()
      expect(screen.getByText('Повторить')).toBeInTheDocument()
    }, { timeout: 5000 })
  })

  it('shows null data message', async () => {
    mockGetSettings.mockResolvedValue({ data: { success: true, data: null } } as never)
    render(<PayoutSettingsSection masterId="m1" actorRole="SUPER_ADMIN" />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Настройки выплат не заданы')).toBeInTheDocument()
    })
  })

  it('verify button visible for PENDING_REVIEW, hidden for VERIFIED and UNVERIFIED', async () => {
    // PENDING_REVIEW → visible
    mockGetSettings.mockResolvedValue({ data: { success: true, data: settings } } as never)
    const { unmount } = render(<PayoutSettingsSection masterId="m1" actorRole="SUPER_ADMIN" />, { wrapper })
    await waitFor(() => expect(screen.getByText('Верифицировать')).toBeInTheDocument())
    unmount()

    // VERIFIED → hidden
    mockGetSettings.mockResolvedValue({
      data: { success: true, data: { ...settings, verificationStatus: 'VERIFIED' } },
    } as never)
    const { unmount: u2 } = render(<PayoutSettingsSection masterId="m1" actorRole="SUPER_ADMIN" />, { wrapper })
    await waitFor(() => expect(screen.getByText('Верифицированы')).toBeInTheDocument())
    expect(screen.queryByText('Верифицировать')).not.toBeInTheDocument()
    u2()

    // UNVERIFIED → hidden
    mockGetSettings.mockResolvedValue({
      data: { success: true, data: { ...settings, verificationStatus: 'UNVERIFIED' } },
    } as never)
    render(<PayoutSettingsSection masterId="m1" actorRole="SUPER_ADMIN" />, { wrapper })
    await waitFor(() => expect(screen.getByText('Не заполнены')).toBeInTheDocument())
    expect(screen.queryByText('Верифицировать')).not.toBeInTheDocument()
  })

  it('reject button opens dialog, hidden for UNVERIFIED', async () => {
    mockGetSettings.mockResolvedValue({ data: { success: true, data: settings } } as never)
    const { unmount } = render(<PayoutSettingsSection masterId="m1" actorRole="SUPER_ADMIN" />, { wrapper })
    await waitFor(() => expect(screen.getByText('Отклонить')).toBeInTheDocument())
    fireEvent.click(screen.getByText('Отклонить'))
    expect(screen.getByText('Отклонить настройки выплат')).toBeInTheDocument()
    unmount()

    // UNVERIFIED → no reject
    mockGetSettings.mockResolvedValue({
      data: { success: true, data: { ...settings, verificationStatus: 'UNVERIFIED' } },
    } as never)
    render(<PayoutSettingsSection masterId="m1" actorRole="SUPER_ADMIN" />, { wrapper })
    await waitFor(() => expect(screen.getByText('Не заполнены')).toBeInTheDocument())
    expect(screen.queryByText('Отклонить')).not.toBeInTheDocument()
  })

  it('SUPPORT role hides action buttons but renders data', async () => {
    mockGetSettings.mockResolvedValue({ data: { success: true, data: settings } } as never)
    render(<PayoutSettingsSection masterId="m1" actorRole="SUPPORT" />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('**** 5678')).toBeInTheDocument()
    })
    expect(screen.queryByText('Верифицировать')).not.toBeInTheDocument()
    expect(screen.queryByText('Отклонить')).not.toBeInTheDocument()
  })
})
