import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

/**
 * Фаза 4 — quick-action пиллы командного чата: `px-2.5 py-2 text-xs` ≈ 30px по
 * высоте (ниже 44px-порога для пальца) внутри `overflow-x-auto scrollbar-none`,
 * то есть контролы уезжали за правый край без единого признака. Их три и число
 * фиксировано → перенос по строкам.
 */

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/master/team-chat',
  useSearchParams: () => new URLSearchParams(),
}))

const mockGetMyProfile = vi.fn()

vi.mock('@/lib/api', () => ({
  mastersApi: { getMyProfile: () => mockGetMyProfile() },
}))

vi.mock('@/hooks/useTeamChat', () => ({
  useTeamMessages: () => ({ data: [], isLoading: false }),
  useSendTeamMessage: () => ({ mutate: vi.fn(), isPending: false }),
}))

import TeamChatPage from '../page'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  mockGetMyProfile.mockResolvedValue({
    data: { success: true, data: { id: 'm1', profileType: 'SALON_OWNER' } },
  })
})

describe('TeamChatPage — quick actions', () => {
  it('quick-action pills carry the 44px coarse-pointer floor', async () => {
    await act(async () => { render(<TeamChatPage />, { wrapper }) })

    const pill = await screen.findByRole('button', { name: /опаздываю/i })
    expect(pill.className).toContain('[@media(pointer:coarse)]:min-h-11')
  })

  it('quick-action pills wrap instead of scrolling out of sight', async () => {
    await act(async () => { render(<TeamChatPage />, { wrapper }) })

    const pill = await screen.findByRole('button', { name: /опаздываю/i })
    const bar = pill.parentElement as HTMLElement
    expect(bar.className).toMatch(/flex-wrap/)
    expect(bar.className).not.toMatch(/overflow-x-auto/)
    expect(bar.className).not.toMatch(/scrollbar-none/)
  })
})
