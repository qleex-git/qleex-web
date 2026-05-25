import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/useMasters', () => ({
  useMastersList: vi.fn(),
  normalizeFilters: vi.fn((f: Record<string, unknown>) => f),
}))

vi.mock('@/hooks/useDebounce', () => ({
  useDebounce: (value: string) => value,
}))

vi.mock('@/stores/city', () => ({
  useCityStore: () => ({ selectedCity: { id: 'ekaterinburg', slug: 'ekaterinburg', name: 'Екатеринбург', timezone: 'Asia/Yekaterinburg' } }),
}))

const mockReplace = vi.fn()
const mockSearchParams = new URLSearchParams()
vi.mock('next/navigation', () => ({
  useSearchParams: () => mockSearchParams,
  useRouter: () => ({ replace: mockReplace, push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/masters',
}))

import { MastersCatalogClient } from '../client'
import { useMastersList } from '@/hooks/useMasters'

const mockUseMastersList = vi.mocked(useMastersList)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const defaultProps = {
  initialQuery: {},
  initialData: null,
}

beforeEach(() => vi.clearAllMocks())

const baseMaster = {
  city: 'Екатеринбург',
  services: [{ id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60, active: true, sortOrder: 0, autoConfirm: false }],
  cancellationWindowHours: 24,
  reviewCount: 0,
}

describe('MastersCatalogClient', () => {
  it('renders page title with city', () => {
    mockUseMastersList.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as never)
    render(<MastersCatalogClient {...defaultProps} />, { wrapper })
    expect(screen.getByText(/Мастера · Екатеринбург/)).toBeInTheDocument()
  })

  it('renders search input', () => {
    mockUseMastersList.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as never)
    render(<MastersCatalogClient {...defaultProps} />, { wrapper })
    expect(screen.getByPlaceholderText('Поиск по имени или услуге')).toBeInTheDocument()
  })

  it('renders sort chips', () => {
    mockUseMastersList.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as never)
    render(<MastersCatalogClient {...defaultProps} />, { wrapper })
    expect(screen.getByText('Лучшие')).toBeInTheDocument()
    expect(screen.getByText('По рейтингу')).toBeInTheDocument()
  })

  it('renders masters from hook data', () => {
    mockUseMastersList.mockReturnValue({
      data: [{ ...baseMaster, id: 'm1', displayName: 'Мария' }],
      isLoading: false,
      error: null,
    } as never)
    render(<MastersCatalogClient {...defaultProps} />, { wrapper })
    expect(screen.getByText('Мария')).toBeInTheDocument()
  })

  it('shows error message', () => {
    mockUseMastersList.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('fetch failed'),
    } as never)
    render(<MastersCatalogClient {...defaultProps} />, { wrapper })
    expect(screen.getByText('Не удалось загрузить мастеров')).toBeInTheDocument()
  })

  it('renders featured section when featured masters exist', () => {
    mockUseMastersList.mockReturnValue({
      data: [
        { ...baseMaster, id: 'm1', displayName: 'Анна', featured: true },
        { ...baseMaster, id: 'm2', displayName: 'Иван' },
      ],
      isLoading: false,
      error: null,
    } as never)
    render(<MastersCatalogClient {...defaultProps} />, { wrapper })
    expect(screen.getByText('Рекомендуемые')).toBeInTheDocument()
    expect(screen.getByText('Анна')).toBeInTheDocument()
    expect(screen.getByText('Иван')).toBeInTheDocument()
  })

  it('does not render featured section when no featured masters', () => {
    mockUseMastersList.mockReturnValue({
      data: [{ ...baseMaster, id: 'm1', displayName: 'Иван' }],
      isLoading: false,
      error: null,
    } as never)
    render(<MastersCatalogClient {...defaultProps} />, { wrapper })
    expect(screen.queryByText('Рекомендуемые')).not.toBeInTheDocument()
  })

  it('passes search query to hook', async () => {
    mockUseMastersList.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as never)

    const user = userEvent.setup()
    render(<MastersCatalogClient {...defaultProps} />, { wrapper })

    await user.type(screen.getByPlaceholderText('Поиск по имени или услуге'), 'Мария')
    expect(mockUseMastersList).toHaveBeenCalledWith(
      expect.objectContaining({ city: 'Екатеринбург', q: 'Мария', sort: 'DEFAULT' }),
    )
  })

  it('passes sort to hook when changed', async () => {
    mockUseMastersList.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as never)

    const user = userEvent.setup()
    render(<MastersCatalogClient {...defaultProps} />, { wrapper })

    await user.click(screen.getByText('По рейтингу'))
    expect(mockReplace).toHaveBeenCalledWith(expect.stringContaining('sort=RATING'), expect.anything())
  })

  // M3 tests
  it('sticky search area exists', () => {
    mockUseMastersList.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as never)
    const { container } = render(<MastersCatalogClient {...defaultProps} />, { wrapper })
    // Sticky top is set dynamically via inline style (var(--topbar-h) +
    // var(--banner-stack-h)) so it stays below TopBar + banner stack;
    // the `top-0` class is gone. Match by testid + sticky class instead.
    const stickyEl = container.querySelector('[data-testid="masters-sticky-search"].sticky')
    expect(stickyEl).toBeInTheDocument()
  })

  it('sentinel element exists for IO', () => {
    mockUseMastersList.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as never)
    const { container } = render(<MastersCatalogClient {...defaultProps} />, { wrapper })
    const sentinel = container.querySelector('.h-px')
    expect(sentinel).toBeInTheDocument()
  })

  it('SortChips rendered with h-11', () => {
    mockUseMastersList.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as never)
    render(<MastersCatalogClient {...defaultProps} />, { wrapper })
    const chip = screen.getByText('Лучшие')
    expect(chip.className).toContain('h-11')
  })
})
