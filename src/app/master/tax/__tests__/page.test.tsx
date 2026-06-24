import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  taxApi: { getReserve: vi.fn(), updateSettings: vi.fn() },
}))

// The global next/navigation mock omits notFound() — re-mock so the page's flag guard can call it.
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  notFound: vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
}))

import MasterTaxPage from '../page'
import { taxApi } from '@/lib/api'
import { notFound } from 'next/navigation'

const mockGetReserve = vi.mocked(taxApi.getReserve)
const mockNotFound = vi.mocked(notFound)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const reserve = {
  npdEnabled: true, currentMonthIncomeRubles: 50000, currentMonthReserveRubles: 1500,
  effectiveRatePercent: 3, ytdIncomeRubles: 200000, annualCeilingRubles: 2400000,
  ceilingUsedPercent: 8, overCeiling: false, deductionRemainingRubles: 8000,
  nextPaymentDeadline: '2026-07-28',
}
const resolve = (data: typeof reserve) => ({ data: { success: true, data } }) as never

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('NEXT_PUBLIC_TAX_ENABLED', 'true')
  vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'true')
})

describe('Master Tax Page', () => {
  it('calls notFound() when the tax flag is off', () => {
    vi.stubEnv('NEXT_PUBLIC_TAX_ENABLED', 'false')
    mockGetReserve.mockResolvedValue(resolve(reserve))
    expect(() => render(<MasterTaxPage />, { wrapper })).toThrow()
    expect(mockNotFound).toHaveBeenCalled()
  })

  it('calls notFound() when payments are off — tax is payments-gated', () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'false')
    mockGetReserve.mockResolvedValue(resolve(reserve))
    expect(() => render(<MasterTaxPage />, { wrapper })).toThrow()
    expect(mockNotFound).toHaveBeenCalled()
  })

  it('renders the reserve card with the rate and deadline when NPD is on', async () => {
    mockGetReserve.mockResolvedValue(resolve(reserve))

    await act(async () => { render(<MasterTaxPage />, { wrapper }) })

    await waitFor(() => expect(screen.getByTestId('master-tax-reserve')).toBeInTheDocument())
    const card = screen.getByTestId('master-tax-reserve')
    expect(card).toHaveTextContent(/НПД 3%/)
    expect(card).toHaveTextContent(/28 июля/) // parseISO → tz-stable
    expect(mockNotFound).not.toHaveBeenCalled()
  })

  it('shows onboarding (not the reserve) when NPD is not enabled', async () => {
    mockGetReserve.mockResolvedValue(resolve({ ...reserve, npdEnabled: false }))

    await act(async () => { render(<MasterTaxPage />, { wrapper }) })

    await waitFor(() => expect(screen.getByTestId('master-tax-onboarding')).toBeInTheDocument())
    expect(screen.queryByTestId('master-tax-reserve')).not.toBeInTheDocument()
  })

  it('flags an overrun of the 2.4M ceiling', async () => {
    mockGetReserve.mockResolvedValue(resolve({ ...reserve, ytdIncomeRubles: 2500000, ceilingUsedPercent: 100, overCeiling: true }))

    await act(async () => { render(<MasterTaxPage />, { wrapper }) })

    await waitFor(() => expect(screen.getByTestId('master-tax-ceiling')).toBeInTheDocument())
    expect(screen.getByText(/Лимит 2,4 млн ₽ превышен/)).toBeInTheDocument()
  })
})
