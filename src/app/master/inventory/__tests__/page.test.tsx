import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getInventoryItems: vi.fn(),
    getInventoryMovements: vi.fn(),
    getSuppliers: vi.fn(),
    receiveStock: vi.fn(),
    createSupplier: vi.fn(),
    deleteSupplier: vi.fn(),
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
const mockGetMaterials = vi.mocked(mastersApi.getServiceMaterials)
const mockSetMaterials = vi.mocked(mastersApi.setServiceMaterials)
const mockNotFound = vi.mocked(notFound)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const item = {
  id: 'i1', name: 'Лак', unit: 'мл', unitCostKopecks: 15000, stockMilliunits: 5000,
  lowStockThresholdMilliunits: null, lowStock: false, isActive: true,
}
const lowItem = { ...item, id: 'i2', name: 'Ацетон', lowStock: true }

const profile = { id: 'm1', userId: 'u1', displayName: 'Анна', services: [], schedule: [], portfolio: [] }

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('NEXT_PUBLIC_INVENTORY_ENABLED', 'true')
  mockGetProfile.mockResolvedValue({ data: { success: true, data: profile } } as never)
})

describe('Master Inventory Page', () => {
  it('renders "Склад" + section headings when flag is on', async () => {
    mockGetItems.mockResolvedValue({ data: { success: true, data: [item] } } as never)

    await act(async () => { render(<MasterInventoryPage />, { wrapper }) })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Склад' })).toBeInTheDocument()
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

  it('BOM save is blocked (no silent drop / no request) when a line qty is cleared', async () => {
    const svc = { id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true, sortOrder: 0 }
    mockGetProfile.mockResolvedValue({ data: { success: true, data: { ...profile, services: [svc] } } } as never)
    mockGetItems.mockResolvedValue({ data: { success: true, data: [item] } } as never)
    mockGetMaterials.mockResolvedValue({
      data: { success: true, data: [{ inventoryItemId: 'i1', name: 'Лак', unit: 'мл', quantityMilliunits: 500 }] },
    } as never)
    const user = userEvent.setup({ delay: null })

    await act(async () => { render(<MasterInventoryPage />, { wrapper }) })

    // Expand the service's BOM editor, then clear the existing line's qty (was 0.5).
    await waitFor(() => expect(screen.getByText('Состав')).toBeInTheDocument())
    await user.click(screen.getByText('Состав'))
    const qtyInput = await screen.findByDisplayValue('0.5')
    await user.clear(qtyInput)
    await user.click(screen.getByRole('button', { name: 'Сохранить состав' }))

    expect(toast.error).toHaveBeenCalled()
    expect(mockSetMaterials).not.toHaveBeenCalled()
  })

  /**
   * Фаза 4 — таб-пиллы склада: `px-3 py-1.5` ≈ 30px по высоте, ниже 44px-порога
   * для пальца, и внутри горизонтального скроллера без подсказки края. Табов
   * четыре и число фиксировано → перенос по строкам.
   */
  it('stock tabs carry the 44px coarse-pointer floor and wrap instead of scrolling', async () => {
    mockGetItems.mockResolvedValue({ data: { success: true, data: [item] } } as never)

    await act(async () => { render(<MasterInventoryPage />, { wrapper }) })

    const tab = await screen.findByRole('button', { name: 'Остатки' })
    expect(tab.className).toContain('[@media(pointer:coarse)]:min-h-11')

    const bar = tab.parentElement as HTMLElement
    expect(bar.className).toMatch(/flex-wrap/)
    expect(bar.className).not.toMatch(/overflow-x-auto/)
  })

  it('switches to the «Поставщики» tab and shows its add form', async () => {
    mockGetItems.mockResolvedValue({ data: { success: true, data: [item] } } as never)
    vi.mocked(mastersApi.getSuppliers).mockResolvedValue([] as never)
    const user = userEvent.setup()

    await act(async () => { render(<MasterInventoryPage />, { wrapper }) })

    await user.click(await screen.findByRole('button', { name: 'Поставщики' }))

    expect(await screen.findByRole('heading', { name: 'Поставщики' })).toBeInTheDocument()
    expect(await screen.findByText('Пока нет поставщиков')).toBeInTheDocument()
  })
})
