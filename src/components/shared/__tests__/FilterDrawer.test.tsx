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

  it('instant mode: no Apply/Reset buttons in sheet', () => {
    render(
      <FilterDrawer mode="instant">
        <div>Content</div>
      </FilterDrawer>,
    )
    fireEvent.click(screen.getByText('Фильтры'))
    expect(screen.queryByText('Применить')).not.toBeInTheDocument()
    expect(screen.queryByText('Сбросить')).not.toBeInTheDocument()
  })

  it('draft mode: shows Apply/Reset buttons', () => {
    render(
      <FilterDrawer mode="draft">
        <div>Content</div>
      </FilterDrawer>,
    )
    // Draft mode renders Apply/Reset in both desktop inline and mobile sheet regions
    expect(screen.getAllByText('Применить').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Сбросить').length).toBeGreaterThanOrEqual(1)
  })

  it('draft mode: calls onApply when apply is clicked', () => {
    const onApply = vi.fn()
    render(
      <FilterDrawer mode="draft" onApply={onApply}>
        <div>Content</div>
      </FilterDrawer>,
    )
    // Click the first Apply button (desktop inline)
    fireEvent.click(screen.getAllByText('Применить')[0]!)
    expect(onApply).toHaveBeenCalledTimes(1)
  })

  it('draft mode: calls onReset when reset is clicked', () => {
    const onReset = vi.fn()
    render(
      <FilterDrawer mode="draft" onReset={onReset}>
        <div>Content</div>
      </FilterDrawer>,
    )
    fireEvent.click(screen.getAllByText('Сбросить')[0]!)
    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it('desktop wrapper has role="group" and aria-label', () => {
    render(
      <FilterDrawer>
        <div data-testid="filter">Status</div>
      </FilterDrawer>,
    )
    const group = screen.getByRole('group', { name: 'Фильтры' })
    expect(group).toBeInTheDocument()
    expect(group).toContainElement(screen.getByTestId('filter'))
  })
})
