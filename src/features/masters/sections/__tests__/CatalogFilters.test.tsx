import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CatalogFilters } from '../CatalogFilters'
import type { MasterFilters } from '@/hooks/useMasters'

vi.mock('@/lib/utils', () => ({
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}))

const emptyFilters: MasterFilters = {}

function renderFilters(overrides: Partial<React.ComponentProps<typeof CatalogFilters>> = {}) {
  const defaults = {
    filters: emptyFilters,
    onChange: vi.fn(),
    onReset: vi.fn(),
  }
  return render(<CatalogFilters {...defaults} {...overrides} />)
}

describe('CatalogFilters', () => {
  it('renders sort, category, price, and filter sections', () => {
    renderFilters()
    expect(screen.getByText('Сортировка')).toBeInTheDocument()
    expect(screen.getByText('Категория')).toBeInTheDocument()
    expect(screen.getByText('Цена')).toBeInTheDocument()
    expect(screen.getByText('Фильтры')).toBeInTheDocument()
  })

  it('renders sort options', () => {
    renderFilters()
    expect(screen.getByText('Лучшие')).toBeInTheDocument()
    expect(screen.getByText('По рейтингу')).toBeInTheDocument()
    expect(screen.getByText('Популярные')).toBeInTheDocument()
    expect(screen.getByText('Новые')).toBeInTheDocument()
  })

  it('calls onChange with sort when sort button clicked', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    renderFilters({ onChange })

    await user.click(screen.getByText('По рейтингу'))
    expect(onChange).toHaveBeenCalledWith({ sort: 'RATING' })
  })

  it('renders category pills', () => {
    renderFilters()
    expect(screen.getByText('Волосы')).toBeInTheDocument()
    expect(screen.getByText('Ногти')).toBeInTheDocument()
    expect(screen.getByText('Массаж')).toBeInTheDocument()
  })

  it('toggles category on click', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    renderFilters({ onChange })

    await user.click(screen.getByText('Волосы'))
    expect(onChange).toHaveBeenCalledWith({ category: 'HAIR' })
  })

  it('deselects category when already active', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    renderFilters({ filters: { category: 'HAIR' }, onChange })

    await user.click(screen.getByText('Волосы'))
    expect(onChange).toHaveBeenCalledWith({ category: undefined })
  })

  it('toggles rating filter', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    renderFilters({ onChange })

    await user.click(screen.getByText('4+'))
    expect(onChange).toHaveBeenCalledWith({ minRating: 4 })
  })

  it('toggles "available today" filter', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    renderFilters({ onChange })

    await user.click(screen.getByText('Сегодня'))
    expect(onChange).toHaveBeenCalledWith({ availableToday: true })
  })

  it('shows reset button when filters are active', () => {
    renderFilters({ filters: { sort: 'RATING' } })
    expect(screen.getByText('Сбросить фильтры')).toBeInTheDocument()
  })

  it('hides reset button when no filters active', () => {
    renderFilters({ filters: {} })
    expect(screen.queryByText('Сбросить фильтры')).not.toBeInTheDocument()
  })

  it('calls onReset when reset button clicked', async () => {
    const user = userEvent.setup()
    const onReset = vi.fn()
    renderFilters({ filters: { sort: 'RATING' }, onReset })

    await user.click(screen.getByText('Сбросить фильтры'))
    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it('shows "Рядом" sort option and nearby filter when hasGeo is true', () => {
    renderFilters({ hasGeo: true, onNearbyToggle: vi.fn() })
    expect(screen.getByText('Рядом')).toBeInTheDocument()
    expect(screen.getByText('Поблизости')).toBeInTheDocument()
  })

  it('hides nearby filter when hasGeo is false', () => {
    renderFilters({ hasGeo: false })
    expect(screen.queryByText('Поблизости')).not.toBeInTheDocument()
  })
})
