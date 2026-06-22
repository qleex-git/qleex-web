import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getInventoryItems: vi.fn(),
    getMyProfile: vi.fn(),
    createInventoryItem: vi.fn(),
    updateInventoryItem: vi.fn(),
    deleteInventoryItem: vi.fn(),
    getServiceMaterials: vi.fn(),
    setServiceMaterials: vi.fn(),
  },
}))

// The global setup mock of next/navigation omits notFound() — re-mock here so the
// page's flag guard can call it (and we can assert it).
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  notFound: vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
}))

import MasterInventoryPage from '../page'
import { mastersApi } from '@/lib/api'
import { notFound } from 'next/navigation'

const mockGetItems = vi.mocked(mastersApi.getInventoryItems)
const mockGetProfile = vi.mocked(mastersApi.getMyProfile)
const mockNotFound = vi.mocked(notFound)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const item = {
  id: 'i1', name: 'Лак', unit: 'мл', unitCostKopecks: 15000, stockMilliunits: 5000,
  lowStockThresholdMilliunits: null, lowStock: false, active: true,
}
const lowItem = { ...item, id: 'i2', name: 'Ацетон', lowStock: true }

const profile = { id: 'm1', userId: 'u1', displayName: 'Анна', services: [], schedule: [], portfolio: [] }

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('NEXT_PUBLIC_INVENTORY_ENABLED', 'true')
  mockGetProfile.mockResolvedValue({ data: { success: true, data: profile } } as never)
})

describe('Master Inventory Page', () => {
  it('renders "Инвентарь" + section headings when flag is on', async () => {
    mockGetItems.mockResolvedValue({ data: { success: true, data: [item] } } as never)

    await act(async () => { render(<MasterInventoryPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Инвентарь' })).toBeInTheDocument()
    })
    expect(screen.getByRole('heading', { name: 'Материалы' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Состав услуг' })).toBeInTheDocument()
    expect(mockNotFound).not.toHaveBeenCalled()
  })

  it('lists inventory items from the API', async () => {
    mockGetItems.mockResolvedValue({ data: { success: true, data: [item] } } as never)

    await act(async () => { render(<MasterInventoryPage />, { wrapper }) })

    await waitFor(() => expect(screen.getByText('Лак')).toBeInTheDocument())
  })

  it('renders the low-stock badge for a depleted material', async () => {
    mockGetItems.mockResolvedValue({ data: { success: true, data: [lowItem] } } as never)

    await act(async () => { render(<MasterInventoryPage />, { wrapper }) })

    await waitFor(() => expect(screen.getByText('Ацетон')).toBeInTheDocument())
    expect(screen.getByText('Мало')).toBeInTheDocument()
  })

  it('shows the empty state when there are no materials', async () => {
    mockGetItems.mockResolvedValue({ data: { success: true, data: [] } } as never)

    await act(async () => { render(<MasterInventoryPage />, { wrapper }) })

    await waitFor(() => expect(screen.getByText(/Нет материалов/i)).toBeInTheDocument())
  })

  it('shows the "Добавить" button', async () => {
    mockGetItems.mockResolvedValue({ data: { success: true, data: [item] } } as never)

    await act(async () => { render(<MasterInventoryPage />, { wrapper }) })

    await waitFor(() => expect(screen.getByTestId('master-inventory-add-btn')).toBeInTheDocument())
  })

  it('calls notFound() when the inventory flag is off', () => {
    vi.stubEnv('NEXT_PUBLIC_INVENTORY_ENABLED', 'false')
    mockGetItems.mockResolvedValue({ data: { success: true, data: [] } } as never)

    expect(() => render(<MasterInventoryPage />, { wrapper })).toThrow()
    expect(mockNotFound).toHaveBeenCalled()
  })
})
