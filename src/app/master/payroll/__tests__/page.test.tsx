import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: { getMyProfile: vi.fn() },
}))

vi.mock('@/lib/api/masters', () => ({
  mastersApi: {
    getPayrollStaff: vi.fn(),
    setPayrollConfig: vi.fn(),
    getPayrollStatements: vi.fn(),
    generatePayrollStatement: vi.fn(),
  },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  notFound: vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
}))

import MasterPayrollPage from '../page'
import { mastersApi as barrelApi } from '@/lib/api'
import { mastersApi as payrollApi } from '@/lib/api/masters'
import { notFound } from 'next/navigation'

const mockProfile = vi.mocked(barrelApi.getMyProfile)
const mockStaff = vi.mocked(payrollApi.getPayrollStaff)
const mockStatements = vi.mocked(payrollApi.getPayrollStatements)
const mockNotFound = vi.mocked(notFound)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  mockStatements.mockResolvedValue([] as never)
})

describe('Master Payroll Page', () => {
  it('404s when the flag is off', () => {
    vi.stubEnv('NEXT_PUBLIC_PAYROLL_ENABLED', 'false')
    expect(() => render(<MasterPayrollPage />, { wrapper })).toThrow()
    expect(mockNotFound).toHaveBeenCalled()
  })

  it('shows a salon-only notice for an individual master', async () => {
    vi.stubEnv('NEXT_PUBLIC_PAYROLL_ENABLED', 'true')
    mockProfile.mockResolvedValue({ data: { success: true, data: { id: 'm1', profileType: 'INDIVIDUAL' } } } as never)

    render(<MasterPayrollPage />, { wrapper })

    expect(await screen.findByText('Раздел для владельцев салона')).toBeInTheDocument()
  })

  it('lists staff with their scheme for a salon owner', async () => {
    vi.stubEnv('NEXT_PUBLIC_PAYROLL_ENABLED', 'true')
    mockProfile.mockResolvedValue({ data: { success: true, data: { id: 'm1', profileType: 'SALON_OWNER' } } } as never)
    mockStaff.mockResolvedValue([
      { salonMasterId: 's1', displayName: 'Анна', isActive: true, config: { salonMasterId: 's1', schemeType: 'PERCENT_OF_REVENUE', percentBps: 4000, salaryKopecks: null } },
    ] as never)

    render(<MasterPayrollPage />, { wrapper })

    expect(await screen.findByText('Команда · ЗП')).toBeInTheDocument()
    expect(await screen.findByText('Анна')).toBeInTheDocument()
    expect(await screen.findByText('Сформировать ведомость за период')).toBeInTheDocument()
  })
})
