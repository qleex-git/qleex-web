import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { FilterBar } from '../FilterBar'
import type { MasterFilters } from '@/hooks/useMasters'

// Mock ResponsiveSheet — render children directly when open
vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ open, children, title }: { open: boolean; children: React.ReactNode; title: string }) =>
    open ? React.createElement('div', { 'data-testid': `sheet-${title}` }, children) : null,
}))

const defaultFilters: MasterFilters = {}
let onChange: ReturnType<typeof vi.fn<(filters: MasterFilters) => void>>

beforeEach(() => {
  onChange = vi.fn()
})

describe('FilterBar', () => {
  it('renders 5 filter pills', () => {
    render(<FilterBar filters={defaultFilters} onChange={onChange} />)
    const pills = screen.getAllByTestId('filter-pill')
    expect(pills).toHaveLength(5)
  })

  it('category pill opens sheet with 12 categories (incl «Другое») + Все', async () => {
    const user = userEvent.setup()
    render(<FilterBar filters={defaultFilters} onChange={onChange} />)
    await user.click(screen.getByText('Категория'))
    const picker = screen.getByTestId('category-picker')
    expect(picker).toBeInTheDocument()
    // 12 categories + "Все" = 13 buttons
    expect(within(picker).getAllByRole('button')).toHaveLength(13)
    expect(within(picker).getByText('Другое')).toBeInTheDocument()
  })

  it('selecting category calls onChange with category', async () => {
    const user = userEvent.setup()
    render(<FilterBar filters={defaultFilters} onChange={onChange} />)
    await user.click(screen.getByText('Категория'))
    await user.click(screen.getByText('Стрижки'))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ category: 'HAIRCUTS' }))
  })

  it('active category pill shows category label', () => {
    render(<FilterBar filters={{ category: 'MANICURE' }} onChange={onChange} />)
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
  })

  it('price pill opens sheet with 4 presets', async () => {
    const user = userEvent.setup()
    render(<FilterBar filters={defaultFilters} onChange={onChange} />)
    await user.click(screen.getByText('Цена'))
    const picker = screen.getByTestId('price-picker')
    expect(picker).toBeInTheDocument()
    expect(screen.getByText('До 1 000 ₽')).toBeInTheDocument()
    expect(screen.getByText('От 5 000 ₽')).toBeInTheDocument()
  })

  it('selecting price preset calls onChange with range', async () => {
    const user = userEvent.setup()
    render(<FilterBar filters={defaultFilters} onChange={onChange} />)
    await user.click(screen.getByText('Цена'))
    await user.click(screen.getByText('1 000–3 000 ₽'))
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ priceMin: 1000, priceMax: 3000 }),
    )
  })

  it('custom price validates min <= max', async () => {
    const user = userEvent.setup()
    render(<FilterBar filters={defaultFilters} onChange={onChange} />)
    await user.click(screen.getByText('Цена'))
    await user.type(screen.getByTestId('price-min-input'), '5000')
    await user.type(screen.getByTestId('price-max-input'), '1000')
    await user.click(screen.getByText('OK'))
    expect(screen.getByTestId('price-error')).toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('rating sheet shows 3 options', async () => {
    const user = userEvent.setup()
    render(<FilterBar filters={defaultFilters} onChange={onChange} />)
    await user.click(screen.getByText('Рейтинг'))
    const picker = screen.getByTestId('rating-picker')
    expect(within(picker).getAllByRole('button')).toHaveLength(3)
  })

  it('selecting rating calls onChange with minRating', async () => {
    const user = userEvent.setup()
    render(<FilterBar filters={defaultFilters} onChange={onChange} />)
    await user.click(screen.getByText('Рейтинг'))
    await user.click(screen.getByText('4.0+'))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ minRating: 4.0 }))
  })

  it('available today toggle on/off', async () => {
    const user = userEvent.setup()
    render(<FilterBar filters={defaultFilters} onChange={onChange} />)
    await user.click(screen.getByText('Работает сегодня'))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ availableToday: true }))
  })

  it('active filter pill shows clear button', () => {
    render(<FilterBar filters={{ category: 'HAIRCUTS' }} onChange={onChange} />)
    expect(screen.getByTestId('filter-clear')).toBeInTheDocument()
  })

  it('clicking clear button removes filter', async () => {
    const user = userEvent.setup()
    render(<FilterBar filters={{ category: 'HAIRCUTS' }} onChange={onChange} />)
    await user.click(screen.getByTestId('filter-clear'))
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ category: undefined }))
  })

  // --- Nearby toggle ---

  it('renders Рядом pill when onNearbyToggle provided', () => {
    render(<FilterBar filters={defaultFilters} onChange={onChange} onNearbyToggle={vi.fn()} />)
    expect(screen.getByText('Рядом')).toBeInTheDocument()
  })

  it('calls onNearbyToggle when Рядом pill clicked', async () => {
    const onNearbyToggle = vi.fn()
    const user = userEvent.setup()
    render(<FilterBar filters={defaultFilters} onChange={onChange} onNearbyToggle={onNearbyToggle} />)
    await user.click(screen.getByText('Рядом'))
    expect(onNearbyToggle).toHaveBeenCalled()
  })

  it('does not render Рядом pill when onNearbyToggle not provided', () => {
    render(<FilterBar filters={defaultFilters} onChange={onChange} />)
    expect(screen.queryByText('Рядом')).not.toBeInTheDocument()
  })
})
