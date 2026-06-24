import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getMyProfile: vi.fn(),
    deactivateProfile: vi.fn(),
    activateProfile: vi.fn(),
    restoreProfile: vi.fn(),
    requestProfileDeletion: vi.fn(),
  },
}))
vi.mock('@/components/shared/PendingProfileDeletionBanner', () => ({
  PendingProfileDeletionBanner: () => <div data-testid="deletion-banner" />,
}))
vi.mock('@/components/shared/DeleteProfileDialog', () => ({
  DeleteProfileDialog: ({ trigger }: { trigger: React.ReactNode }) => <>{trigger}</>,
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { MasterProfileLifecycleSection } from '../MasterProfileLifecycleSection'
import { mastersApi } from '@/lib/api'

const mockGetProfile = vi.mocked(mastersApi.getMyProfile)
const mockDeactivate = vi.mocked(mastersApi.deactivateProfile)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

function mockProfile(data: Record<string, unknown>) {
  mockGetProfile.mockResolvedValue({ data: { success: true, data } } as never)
}

beforeEach(() => vi.clearAllMocks())

describe('MasterProfileLifecycleSection', () => {
  it('reads the `active` wire field — an active profile offers «Приостановить»', async () => {
    mockProfile({ id: 'm1', active: true })
    await act(async () => { render(<MasterProfileLifecycleSection />, { wrapper }) })

    const toggle = await waitFor(() => screen.getByTestId('lifecycle-toggle'))
    expect(toggle).toHaveTextContent('Приостановить')
    expect(screen.getByText('Профиль активен')).toBeInTheDocument()
  })

  it('a self-paused profile (active=false) offers «Возобновить»', async () => {
    mockProfile({ id: 'm1', active: false })
    await act(async () => { render(<MasterProfileLifecycleSection />, { wrapper }) })

    const toggle = await waitFor(() => screen.getByTestId('lifecycle-toggle'))
    expect(toggle).toHaveTextContent('Возобновить')
    expect(screen.getByText('Профиль приостановлен')).toBeInTheDocument()
  })

  it('pausing an active profile calls deactivateProfile (no «уже активен» mismatch)', async () => {
    mockProfile({ id: 'm1', active: true })
    mockDeactivate.mockResolvedValue({ data: { success: true, data: {} } } as never)
    const user = userEvent.setup()

    await act(async () => { render(<MasterProfileLifecycleSection />, { wrapper }) })
    await user.click(await waitFor(() => screen.getByTestId('lifecycle-toggle')))

    expect(mockDeactivate).toHaveBeenCalled()
    expect(mastersApi.activateProfile).not.toHaveBeenCalled()
  })

  it('an admin-BLOCKED profile shows the blocked plate + support — never a (broken) resume toggle', async () => {
    mockProfile({ id: 'm1', active: true, moderationStatus: 'BLOCKED' })
    await act(async () => { render(<MasterProfileLifecycleSection />, { wrapper }) })

    await waitFor(() => expect(screen.getByTestId('lifecycle-blocked')).toBeInTheDocument())
    expect(screen.getByText(/заблокирован администрацией/i)).toBeInTheDocument()
    expect(screen.queryByTestId('lifecycle-toggle')).not.toBeInTheDocument()
    const support = screen.getByText(/Написать в поддержку/i).closest('a')
    expect(support?.getAttribute('href')).toMatch(/^mailto:hello@qleex\.com/)
  })
})
