import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import axios from 'axios'

// Regression guard: a master USER with no master PROFILE (GET /app/masters/me →
// 404) used to send the master dashboard into an infinite remount/refetch loop —
// page.tsx gated the dashboard mount on the profile query's `isLoading`, which
// toggles back to true on every refetch (DashboardIndividual shares that exact
// query and its mount re-triggers a fetch). The fix gates on `isFetched`
// (monotonic). This test fails (hundreds of calls) if that regresses.

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: () => true }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: { id: 'm1', role: 'MASTER' } }),
}))

const mocks = vi.hoisted(() => {
  const notFound = () => Promise.reject({ isAxiosError: true, response: { status: 404 } })
  return {
    getMyStats: vi.fn(notFound),
    getMyProfile: vi.fn(notFound),
    getMyFeeStatus: vi.fn(notFound),
    getEarnings: vi.fn(notFound),
    getEarningsDaily: vi.fn(notFound),
    list: vi.fn(() => Promise.resolve({ data: { data: [] } })),
  }
})

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getMyStats: mocks.getMyStats,
    getMyProfile: mocks.getMyProfile,
    getMyFeeStatus: mocks.getMyFeeStatus,
    getEarnings: mocks.getEarnings,
    getEarningsDaily: mocks.getEarningsDaily,
    exportEarningsCsv: vi.fn(),
  },
  bookingsApi: {
    list: mocks.list,
    confirm: vi.fn(), complete: vi.fn(), cancel: vi.fn(), noShow: vi.fn(),
    create: vi.fn(), reschedule: vi.fn(), arrive: vi.fn(),
  },
}))

import DashboardPage from '../page'

describe('master dashboard — no-profile (404) does not storm', () => {
  beforeEach(() => {
    mocks.getMyStats.mockClear()
    mocks.getMyProfile.mockClear()
    mocks.getEarnings.mockClear()
  })

  it('settles after a handful of fetches instead of looping', async () => {
    const qc = new QueryClient({
      defaultOptions: {
        queries: {
          staleTime: 60_000,
          retry: (failureCount, error) => {
            if (axios.isCancel(error)) return false
            const status = axios.isAxiosError(error) ? error.response?.status : undefined
            if (status !== undefined && status >= 400 && status < 500) return false
            return failureCount < 1
          },
        },
      },
    })

    render(
      <QueryClientProvider client={qc}>
        <DashboardPage />
      </QueryClientProvider>
    )

    await new Promise((r) => setTimeout(r, 800))

    // A stable dashboard fetches each endpoint once or twice (page + child share
    // the profile query). A loop calls them hundreds of times.
    expect(mocks.getMyStats.mock.calls.length).toBeLessThan(5)
    expect(mocks.getMyProfile.mock.calls.length).toBeLessThan(5)
    expect(mocks.getEarnings.mock.calls.length).toBeLessThan(5)
  })
})
