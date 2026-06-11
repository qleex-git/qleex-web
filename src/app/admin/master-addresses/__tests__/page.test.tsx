import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

let mockSearchParams = new URLSearchParams()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/admin/master-addresses',
  useSearchParams: () => mockSearchParams,
}))

vi.mock('@/lib/admin-api', () => ({
  adminApi: { listMasterAddresses: vi.fn(), verifyMasterAddress: vi.fn() },
  handleStaffError: vi.fn(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector?: (s: unknown) => unknown) => {
    const state = { user: { id: 'actor-id', role: 'SUPER_ADMIN' } }
    return selector ? selector(state) : state
  },
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

globalThis.ResizeObserver = globalThis.ResizeObserver || class {
  observe() {} ; unobserve() {} ; disconnect() {}
} as unknown as typeof ResizeObserver

import AdminMasterAddressesPage from '../page'
import { adminApi } from '@/lib/admin-api'

const mockList = vi.mocked(adminApi.listMasterAddresses)
const mockVerify = vi.mocked(adminApi.verifyMasterAddress)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const row = {
  masterId: 'm1',
  masterDisplayName: 'Анна Мастер',
  city: 'Москва',
  address: 'Где-то у трёх берёз',
  shortAddress: null,
  latitude: null,
  longitude: null,
  geoSource: 'MANUAL',
  precisionLevel: 'NONE',
  addressVerification: 'NEEDS_VERIFICATION' as const,
  landmark: null,
  updatedAt: '2026-06-10T10:00:00Z',
}

beforeEach(() => {
  vi.clearAllMocks()
  mockSearchParams = new URLSearchParams()
})

describe('AdminMasterAddressesPage', () => {
  it('lists rows needing verification', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [row] } } as never)
    render(<AdminMasterAddressesPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Анна Мастер')).toBeInTheDocument()
      expect(screen.getByText('Где-то у трёх берёз')).toBeInTheDocument()
    })
    expect(mockList).toHaveBeenCalledWith(0, 50, 'NEEDS_VERIFICATION')
  })

  it('APPROVE opens the reason dialog and submits the right body', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [row] } } as never)
    mockVerify.mockResolvedValue({ data: { success: true } } as never)
    render(<AdminMasterAddressesPage />, { wrapper })
    await waitFor(() => expect(screen.getByText('Подтвердить')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Подтвердить'))
    const textarea = await screen.findByTestId('reason-textarea')
    fireEvent.change(textarea, { target: { value: 'адрес корректный' } })
    // The confirm button inside the dialog.
    const confirmBtns = screen.getAllByText('Подтвердить')
    fireEvent.click(confirmBtns[confirmBtns.length - 1]!)

    await waitFor(() => {
      expect(mockVerify).toHaveBeenCalledWith('m1', { action: 'APPROVE', reason: 'адрес корректный' })
    })
  })

  it('SNAP submit is disabled until coords + reason are valid, then sends SNAP body', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [row] } } as never)
    mockVerify.mockResolvedValue({ data: { success: true } } as never)
    render(<AdminMasterAddressesPage />, { wrapper })
    await waitFor(() => expect(screen.getByText('Исправить координаты')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Исправить координаты'))
    const save = (await screen.findByText('Сохранить')).closest('button') as HTMLButtonElement
    expect(save).toBeDisabled()

    fireEvent.change(screen.getByLabelText('Широта'), { target: { value: '55.7601' } })
    fireEvent.change(screen.getByLabelText('Долгота'), { target: { value: '37.6089' } })
    fireEvent.change(screen.getByLabelText('Причина'), { target: { value: 'снап по геокодеру' } })
    expect(save).not.toBeDisabled()

    fireEvent.click(save)
    await waitFor(() => {
      expect(mockVerify).toHaveBeenCalledWith('m1', {
        action: 'SNAP', reason: 'снап по геокодеру', latitude: 55.7601, longitude: 37.6089,
      })
    })
  })

  it('shows empty state when queue is clear', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    render(<AdminMasterAddressesPage />, { wrapper })
    await waitFor(() => {
      expect(screen.getByText('Очередь пуста — все адреса проверены')).toBeInTheDocument()
    })
  })
})
