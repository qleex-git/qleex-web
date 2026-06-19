import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/admin-api', () => ({
  supportApi: { searchUsers: vi.fn() },
}))

import SupportUsersPage from '../page'
import { supportApi } from '@/lib/admin-api'

const mockSearchUsers = vi.mocked(supportApi.searchUsers)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const user = {
  id: 'u1-abcdef12-3456',
  role: 'CLIENT' as const,
  status: 'ACTIVE' as const,
  telegramClientChatId: 12345,
  createdAt: '2024-01-10T10:00:00Z',
  identifiers: [{ provider: 'PHONE', value: '+79001234567', verified: true }],
}

beforeEach(() => vi.clearAllMocks())

describe('SupportUsersPage', () => {
  it('renders heading', () => {
    mockSearchUsers.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<SupportUsersPage />, { wrapper })
    expect(screen.getByText('Пользователи')).toBeInTheDocument()
  })

  it('renders Найти button', () => {
    mockSearchUsers.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<SupportUsersPage />, { wrapper })
    expect(screen.getByText('Найти')).toBeInTheDocument()
  })

  it('renders search results', async () => {
    mockSearchUsers.mockResolvedValue({ data: { success: true, data: [user] } } as never)
    render(<SupportUsersPage />, { wrapper })
    await waitFor(() => {
      // DataSurface renders both mobile cards and desktop table
      expect(screen.getAllByText('+79001234567').length).toBeGreaterThanOrEqual(1)
      expect(screen.getAllByText('CLIENT').length).toBeGreaterThanOrEqual(1)
      // Status renders the RU label, not the raw enum.
      expect(screen.getAllByText('Активен').length).toBeGreaterThanOrEqual(1)
      expect(screen.getAllByText('12345').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('renders "Введите запрос для поиска" when no search and empty results', async () => {
    mockSearchUsers.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<SupportUsersPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Введите запрос для поиска')).toBeInTheDocument()
    })
  })

  it('renders "Пользователи не найдены" after search with no results', async () => {
    mockSearchUsers.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<SupportUsersPage />, { wrapper })

    const input = screen.getByPlaceholderText('Поиск по телефону или email...')
    fireEvent.change(input, { target: { value: 'nonexistent' } })
    fireEvent.click(screen.getByText('Найти'))

    await waitFor(() => {
      expect(screen.getByText('Пользователи не найдены')).toBeInTheDocument()
    })
  })

  it('renders error card on initial load error', async () => {
    mockSearchUsers.mockRejectedValue(new Error('Network error'))
    render(<SupportUsersPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Повторить')).toBeInTheDocument()
    })
  })
})
