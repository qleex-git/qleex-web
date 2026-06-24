import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mockReplace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn() }),
  usePathname: () => '/admin/moderation',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/lib/admin-api', () => ({
  adminApi: {
    listModerationQueue: vi.fn(),
    approveMaster: vi.fn(),
    rejectMaster: vi.fn(),
    blockMaster: vi.fn(),
    unblockMaster: vi.fn(),
  },
  handleStaffError: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: { user: { role: string } }) => unknown) => sel({ user: { role: 'ADMIN' } }),
}))

import AdminModerationPage from '../page'
import { adminApi } from '@/lib/admin-api'

const mockList = vi.mocked(adminApi.listModerationQueue)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const pending = {
  id: 'm1',
  userId: 'u1',
  displayName: 'Анна Иванова',
  city: 'Москва',
  avatarUrl: null,
  bio: null,
  slug: 'anna',
  moderationStatus: 'PENDING' as const,
  moderationReasonCategory: null,
  moderationReasonNote: null,
  submittedAt: '2024-01-14T10:00:00Z',
  moderatedAt: null,
  profileCompleteness: 80,
  createdAt: '2024-01-13T10:00:00Z',
}

beforeEach(() => vi.clearAllMocks())

describe('AdminModerationPage', () => {
  it('renders heading', () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminModerationPage />, { wrapper })
    expect(screen.getAllByText('Модерация мастеров').length).toBeGreaterThanOrEqual(1)
  })

  it('queries PENDING status by default', () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminModerationPage />, { wrapper })
    expect(mockList).toHaveBeenCalledWith('PENDING')
  })

  it('renders profileCompleteness instead of serviceCount', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [pending] } } as never)
    render(<AdminModerationPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getAllByText(/Заполнен: 80%/).length).toBeGreaterThanOrEqual(1)
      expect(screen.getAllByText('80%').length).toBeGreaterThanOrEqual(1)
    })
    expect(screen.queryByText(/Услуг:/)).toBeNull()
  })

  it('renders status filter buttons', () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminModerationPage />, { wrapper })
    expect(screen.getAllByText('Отклонённые').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Заблокированные').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Одобренные').length).toBeGreaterThanOrEqual(1)
  })

  it('wires selected status filter into the URL', () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminModerationPage />, { wrapper })
    const btn = screen.getAllByText('Отклонённые').find((el) => el.tagName === 'BUTTON')!
    fireEvent.click(btn)
    expect(mockReplace).toHaveBeenCalledWith(
      expect.stringContaining('status=REJECTED'),
      expect.anything(),
    )
  })

  it('hides approve/reject for non-PENDING rows but keeps Block on APPROVED', async () => {
    const approved = { ...pending, id: 'm2', displayName: 'Мария', moderationStatus: 'APPROVED' as const }
    mockList.mockResolvedValue({ data: { success: true, data: [approved] } } as never)
    render(<AdminModerationPage />, { wrapper })
    await waitFor(() => expect(screen.getAllByText('Мария').length).toBeGreaterThanOrEqual(1))
    expect(screen.queryByText('Одобрить')).toBeNull()
    expect(screen.queryByText('Отклонить')).toBeNull()
    expect(screen.getAllByText('Заблокировать').length).toBeGreaterThanOrEqual(1)
  })

  it('renders empty state', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminModerationPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getAllByText(/Очередь пуста/).length).toBeGreaterThanOrEqual(1)
    })
  })

  it('shows «Разблокировать» (and hides «Заблокировать»/«Одобрить») for a BLOCKED row', async () => {
    const blocked = { ...pending, id: 'm3', displayName: 'Кри', moderationStatus: 'BLOCKED' as const }
    mockList.mockResolvedValue({ data: { success: true, data: [blocked] } } as never)
    render(<AdminModerationPage />, { wrapper })
    await waitFor(() => expect(screen.getAllByText('Кри').length).toBeGreaterThanOrEqual(1))
    expect(screen.getAllByText('Разблокировать').length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByText('Заблокировать')).toBeNull()
    expect(screen.queryByText('Одобрить')).toBeNull()
  })

  it('unblocks a BLOCKED master via the reason dialog', async () => {
    const blocked = { ...pending, id: 'm3', displayName: 'Кри', moderationStatus: 'BLOCKED' as const }
    mockList.mockResolvedValue({ data: { success: true, data: [blocked] } } as never)
    vi.mocked(adminApi.unblockMaster).mockResolvedValue({ data: { success: true, data: blocked } } as never)
    render(<AdminModerationPage />, { wrapper })
    await waitFor(() => expect(screen.getAllByText('Кри').length).toBeGreaterThanOrEqual(1))

    fireEvent.click(screen.getAllByText('Разблокировать')[0]!)
    // Reason is required (≥5 chars) — fill it, then confirm.
    fireEvent.change(screen.getByTestId('reason-textarea'), { target: { value: 'апелляция одобрена' } })
    fireEvent.click(screen.getByTestId('reason-confirm-button'))

    await waitFor(() => expect(adminApi.unblockMaster).toHaveBeenCalledWith('m3', 'апелляция одобрена'))
  })
})
