import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/admin-api', () => ({
  adminApi: { listAudit: vi.fn(), listAuditActions: vi.fn(), exportAuditCsv: vi.fn() },
}))

import AdminAuditPage from '../page'
import { adminApi } from '@/lib/admin-api'

const mockListAudit = vi.mocked(adminApi.listAudit)
const mockListActions = vi.mocked(adminApi.listAuditActions)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  mockListActions.mockResolvedValue({ data: { success: true, data: ['USER_LOGIN', 'TEST'] } } as never)
})

describe('AdminAuditPage', () => {
  const page = (items: unknown[]) => ({
    data: { success: true, data: { items, totalElements: items.length, page: 0, size: 50 } },
  })

  it('renders heading', async () => {
    mockListAudit.mockResolvedValue(page([]) as never)
    render(<AdminAuditPage />, { wrapper })
    expect(screen.getByText('Аудит')).toBeInTheDocument()
  })

  it('renders events in both card and table views', async () => {
    mockListAudit.mockResolvedValue(page([{
      id: 'e1', action: 'USER_LOGIN', entityType: 'User', entityId: '12345678-abcd',
      actorId: 'abcdef12-3456', ipAddress: '127.0.0.1', createdAt: '2024-01-15T10:30:00Z',
    }]) as never)
    render(<AdminAuditPage />, { wrapper })
    await waitFor(() => {
      // DataSurface renders both mobile cards and desktop table; the action code
      // is humanized for display (USER_LOGIN → "User login").
      expect(screen.getAllByText('User login').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('renders column headers when events exist', async () => {
    mockListAudit.mockResolvedValue(page([{ id: 'e1', action: 'TEST', createdAt: '2024-01-15T10:00:00Z' }]) as never)
    render(<AdminAuditPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getAllByText('Действие').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('renders empty state', async () => {
    mockListAudit.mockResolvedValue(page([]) as never)
    render(<AdminAuditPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Событий пока нет')).toBeInTheDocument()
    })
  })
})
