import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { FilterDrawer } from '../FilterDrawer'

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

describe('FilterDrawer', () => {
  it('renders children inline on desktop', () => {
    render(
      <FilterDrawer>
        <div data-testid="filter">Status filter</div>
      </FilterDrawer>,
    )
    expect(screen.getByTestId('filter')).toBeInTheDocument()
  })

  it('renders trigger button on mobile', () => {
    render(
      <FilterDrawer>
        <div>Filter</div>
      </FilterDrawer>,
    )
    expect(screen.getByText('Фильтры')).toBeInTheDocument()
  })

  it('shows active count badge', () => {
    render(
      <FilterDrawer activeCount={3}>
        <div>Filter</div>
      </FilterDrawer>,
    )
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('does not show badge when activeCount is 0', () => {
    render(
      <FilterDrawer activeCount={0}>
        <div>Filter</div>
      </FilterDrawer>,
    )
    expect(screen.queryByText('0')).not.toBeInTheDocument()
  })

  it('opens sheet when trigger is clicked', () => {
    render(
      <FilterDrawer>
        <div data-testid="filter-content">Content</div>
      </FilterDrawer>,
    )
    fireEvent.click(screen.getByText('Фильтры'))
    // Sheet opens — apply/reset buttons should appear
    expect(screen.getByText('Применить')).toBeInTheDocument()
    expect(screen.getByText('Сбросить')).toBeInTheDocument()
  })

  it('calls onApply when apply is clicked', () => {
    const onApply = vi.fn()
    render(
      <FilterDrawer onApply={onApply}>
        <div>Content</div>
      </FilterDrawer>,
    )
    fireEvent.click(screen.getByText('Фильтры'))
    fireEvent.click(screen.getByText('Применить'))
    expect(onApply).toHaveBeenCalledTimes(1)
  })

  it('calls onReset when reset is clicked', () => {
    const onReset = vi.fn()
    render(
      <FilterDrawer onReset={onReset}>
        <div>Content</div>
      </FilterDrawer>,
    )
    fireEvent.click(screen.getByText('Фильтры'))
    fireEvent.click(screen.getByText('Сбросить'))
    expect(onReset).toHaveBeenCalledTimes(1)
  })
})
