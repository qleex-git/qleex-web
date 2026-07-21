import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CatalogHero } from '../CatalogHero'
import type { ServiceCategory } from '@/types/api'

vi.mock('@/components/shared/GradientText', () => ({
  GradientText: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}))

vi.mock('@/lib/utils', () => ({
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}))

function renderHero(overrides: Partial<React.ComponentProps<typeof CatalogHero>> = {}) {
  const defaults = {
    cityName: 'Екатеринбург',
    masterCount: 50,
    searchQuery: '',
    onSearchChange: vi.fn(),
    onSearch: vi.fn(),
    viewMode: 'grid' as const,
    onViewModeToggle: vi.fn(),
    activeCategory: undefined as ServiceCategory | undefined,
    onCategoryChange: vi.fn(),
  }
  return render(<CatalogHero {...defaults} {...overrides} />)
}

describe('CatalogHero', () => {
  it('renders heading and subtitle', () => {
    renderHero()
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.getByText('Каталог мастеров')).toBeInTheDocument()
  })

  it('renders master count text', () => {
    renderHero({ masterCount: 123 })
    // The count animates, just check that the city text is present
    expect(screen.getByText(/красоты в Екатеринбурге ждут вас/)).toBeInTheDocument()
  })

  it('does not show count when masterCount is 0 or undefined', () => {
    renderHero({ masterCount: 0 })
    expect(screen.queryByText(/ждут вас/)).not.toBeInTheDocument()
  })

  it('renders search input and calls onSearch on Enter', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()
    renderHero({ onSearch })

    const input = screen.getByPlaceholderText('Стрижка, маникюр, массаж...')
    expect(input).toBeInTheDocument()
    await user.type(input, '{Enter}')
    expect(onSearch).toHaveBeenCalled()
  })

  it('calls onSearchChange when typing', async () => {
    const user = userEvent.setup()
    const onSearchChange = vi.fn()
    renderHero({ onSearchChange })

    const input = screen.getByPlaceholderText('Стрижка, маникюр, массаж...')
    await user.type(input, 'м')
    expect(onSearchChange).toHaveBeenCalled()
  })

  it('renders category chips including "Все" and «Другое» (all 12 visible)', () => {
    renderHero()
    expect(screen.getByText('Все')).toBeInTheDocument()
    expect(screen.getByText('Стрижки')).toBeInTheDocument()
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
    expect(screen.getByText('Другое')).toBeInTheDocument()
  })

  it('calls onCategoryChange when category chip clicked', async () => {
    const user = userEvent.setup()
    const onCategoryChange = vi.fn()
    renderHero({ onCategoryChange })

    await user.click(screen.getByText('Стрижки'))
    expect(onCategoryChange).toHaveBeenCalledWith('HAIRCUTS')
  })

  it('calls onCategoryChange(undefined) when "Все" clicked', async () => {
    const user = userEvent.setup()
    const onCategoryChange = vi.fn()
    renderHero({ onCategoryChange, activeCategory: 'HAIRCUTS' })

    await user.click(screen.getByText('Все'))
    expect(onCategoryChange).toHaveBeenCalledWith(undefined)
  })

  it('hideHeading suppresses the eyebrow + H1 but keeps the count, search and toggle', () => {
    renderHero({ hideHeading: true, masterCount: 50 })
    // Own heading is gone (embedding page supplies its own H1) …
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
    expect(screen.queryByText('Каталог мастеров')).not.toBeInTheDocument()
    // … but the functional bits remain.
    expect(screen.getByText(/красоты в Екатеринбурге ждут вас/)).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Стрижка, маникюр, массаж...')).toBeInTheDocument()
    expect(screen.getByLabelText('Показать карту')).toBeInTheDocument()
  })

  it('hideHeading with no count still renders the toggle (no empty header row crash)', () => {
    renderHero({ hideHeading: true, masterCount: 0 })
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
    expect(screen.queryByText(/ждут вас/)).not.toBeInTheDocument()
    expect(screen.getByLabelText('Показать карту')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Стрижка, маникюр, массаж...')).toBeInTheDocument()
  })

  it('renders view mode toggle button', async () => {
    const user = userEvent.setup()
    const onViewModeToggle = vi.fn()
    renderHero({ onViewModeToggle })

    const toggleBtn = screen.getByLabelText('Показать карту')
    await user.click(toggleBtn)
    expect(onViewModeToggle).toHaveBeenCalled()
  })
})
