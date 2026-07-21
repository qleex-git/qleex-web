import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api/masters', () => ({
  mastersApi: {
    getFinancePnl: vi.fn(),
    getFinanceJournal: vi.fn(),
    getFinancePnlMonthly: vi.fn(),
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
const mockMonthly = vi.mocked(mastersApi.getFinancePnlMonthly)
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
    mockMonthly.mockResolvedValue([
      { month: '2026-05', netProfitKopecks: 50000, incomeKopecks: 80000 },
      { month: '2026-06', netProfitKopecks: 65000, incomeKopecks: 100000 },
    ] as never)
    mockExpenses.mockResolvedValue([] as never)

    render(<MasterFinancePage />, { wrapper })

    expect(await screen.findByText('Финансы')).toBeInTheDocument()
    expect(await screen.findByText('Откуда прибыль')).toBeInTheDocument() // waterfall
    expect(await screen.findByText('Чистая прибыль · 2 мес')).toBeInTheDocument() // sparkline
    expect(await screen.findByText('Чистая прибыль')).toBeInTheDocument()
    expect(await screen.findByText('Касса')).toBeInTheDocument()
    // «Расходы» appears twice (KPI card + section) — assert the unique add-expense button instead.
    expect(await screen.findByText('Добавить')).toBeInTheDocument()
    expect(screen.getAllByText('Расходы').length).toBeGreaterThanOrEqual(1)
    // empty period → warm Касса empty-state + a disabled CSV export button
    expect(await screen.findByText('Пока нет операций')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /CSV/ })).toBeDisabled()
  })

  it('drills the Касса down to a P&L line and back', async () => {
    vi.stubEnv('NEXT_PUBLIC_FINANCE_ENABLED', 'true')
    mockPnl.mockResolvedValue({
      incomeKopecks: 100000, retailIncomeKopecks: 0, materialCostKopecks: 0,
      expensesKopecks: 30000, netProfitKopecks: 70000, expensesByCategory: {},
      deltaIncomePercent: null, deltaNetProfitPercent: null, deltaExpensesPercent: null,
    } as never)
    mockJournal.mockResolvedValue({
      entries: [
        { occurredAt: '2026-06-11T10:00:00Z', type: 'SERVICE_INCOME', direction: 'IN', amountKopecks: 100000, label: 'Маникюр', refId: 'b1' },
        { occurredAt: '2026-06-10T10:00:00Z', type: 'EXPENSE', direction: 'OUT', amountKopecks: 30000, label: 'RENT', refId: 'e1' },
      ],
      totalInKopecks: 100000, totalOutKopecks: 30000, netKopecks: 70000,
    } as never)
    mockMonthly.mockResolvedValue([] as never)
    mockExpenses.mockResolvedValue([] as never)

    render(<MasterFinancePage />, { wrapper })

    // Both operations visible initially; the expense row shows its RU label, never the raw enum 'RENT'.
    expect(await screen.findByText('Маникюр')).toBeInTheDocument()
    expect(screen.queryByText('RENT')).not.toBeInTheDocument()

    // Tap the «Расходы» waterfall segment → Касса drops the income row.
    const expenseDrill = screen.getAllByRole('button', { name: /Расходы/ })[0]!
    await userEvent.click(expenseDrill)
    expect(screen.queryByText('Маникюр')).not.toBeInTheDocument()

    // Tapping the «Чистыми» segment resets the filter to ALL → income returns.
    await userEvent.click(screen.getByRole('button', { name: /Чистыми/ }))
    expect(await screen.findByText('Маникюр')).toBeInTheDocument()
  })

  // M4 — the destructive expense-delete control was a bare 16px icon.
  it('the delete-expense control carries the 44px coarse-pointer floor', async () => {
    vi.stubEnv('NEXT_PUBLIC_FINANCE_ENABLED', 'true')
    mockPnl.mockResolvedValue({
      incomeKopecks: 0, retailIncomeKopecks: 0, materialCostKopecks: 0,
      expensesKopecks: 30000, netProfitKopecks: -30000, expensesByCategory: {},
      deltaIncomePercent: null, deltaNetProfitPercent: null, deltaExpensesPercent: null,
    } as never)
    mockJournal.mockResolvedValue({
      entries: [], totalInKopecks: 0, totalOutKopecks: 30000, netKopecks: -30000,
    } as never)
    mockMonthly.mockResolvedValue([] as never)
    mockExpenses.mockResolvedValue([
      { id: 'e1', category: 'RENT', amountKopecks: 30000, note: null, incurredAt: '2026-06-10T10:00:00Z' },
    ] as never)

    render(<MasterFinancePage />, { wrapper })

    const del = await screen.findByRole('button', { name: 'Удалить расход' })
    expect(del.className).toContain('[@media(pointer:coarse)]:min-h-11')
    expect(del.className).toContain('[@media(pointer:coarse)]:min-w-11')
  })
})
