import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api/masters', () => ({
  mastersApi: {
    getFinancePnl: vi.fn(),
    getFinanceJournal: vi.fn(),
    getExpenses: vi.fn(),
    createExpense: vi.fn(),
    updateExpense: vi.fn(),
    deleteExpense: vi.fn(),
  },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  notFound: vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
}))

import MasterFinancePage from '../page'
import { mastersApi } from '@/lib/api/masters'
import { notFound } from 'next/navigation'

const mockPnl = vi.mocked(mastersApi.getFinancePnl)
const mockJournal = vi.mocked(mastersApi.getFinanceJournal)
const mockExpenses = vi.mocked(mastersApi.getExpenses)
const mockNotFound = vi.mocked(notFound)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('Master Finance Page', () => {
  it('404s when the flag is off', () => {
    vi.stubEnv('NEXT_PUBLIC_FINANCE_ENABLED', 'false')
    expect(() => render(<MasterFinancePage />, { wrapper })).toThrow()
    expect(mockNotFound).toHaveBeenCalled()
  })

  it('renders P&L, expenses and the касса journal when the flag is on', async () => {
    vi.stubEnv('NEXT_PUBLIC_FINANCE_ENABLED', 'true')
    mockPnl.mockResolvedValue({
      incomeKopecks: 100000, retailIncomeKopecks: 0, materialCostKopecks: 5000,
      expensesKopecks: 30000, netProfitKopecks: 65000, expensesByCategory: {},
      deltaIncomePercent: 20, deltaNetProfitPercent: 50, deltaExpensesPercent: null,
    } as never)
    mockJournal.mockResolvedValue({
      entries: [], totalInKopecks: 100000, totalOutKopecks: 35000, netKopecks: 65000,
    } as never)
    mockExpenses.mockResolvedValue([] as never)

    render(<MasterFinancePage />, { wrapper })

    expect(await screen.findByText('Финансы')).toBeInTheDocument()
    expect(await screen.findByText('Откуда прибыль')).toBeInTheDocument() // waterfall
    expect(await screen.findByText('Чистая прибыль')).toBeInTheDocument()
    expect(await screen.findByText('Касса')).toBeInTheDocument()
    // «Расходы» appears twice (KPI card + section) — assert the unique add-expense button instead.
    expect(await screen.findByText('Добавить')).toBeInTheDocument()
    expect(screen.getAllByText('Расходы').length).toBeGreaterThanOrEqual(1)
  })
})
