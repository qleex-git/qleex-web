import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { DataSurface } from '../DataSurface'

const items = [
  { id: 1, name: 'Item 1' },
  { id: 2, name: 'Item 2' },
]

describe('DataSurface', () => {
  // --- Dual render ---
  it('renders cards on mobile and table on desktop', () => {
    render(
      <DataSurface
        items={items}
        renderCard={(item) => <div key={item.id} data-testid={`card-${item.id}`}>{item.name}</div>}
        renderTable={() => <table data-testid="table"><tbody><tr><td>Table</td></tr></tbody></table>}
      />,
    )
    expect(screen.getByTestId('card-1')).toBeInTheDocument()
    expect(screen.getByTestId('card-2')).toBeInTheDocument()
    expect(screen.getByTestId('table')).toBeInTheDocument()
  })

  // --- State priority: Error > Loading (empty) > Stale refetch > Empty > Content ---
  it('error state takes precedence over all', () => {
    render(
      <DataSurface
        items={items}
        isLoading
        errorState={<div>Error</div>}
        emptyState={<div>Empty</div>}
        renderCard={() => <div />}
        renderTable={() => <div />}
      />,
    )
    expect(screen.getByText('Error')).toBeInTheDocument()
    expect(screen.queryByText('Empty')).not.toBeInTheDocument()
    expect(screen.queryByText('Item 1')).not.toBeInTheDocument()
  })

  it('loading with empty items shows skeletons', () => {
    const { container } = render(
      <DataSurface
        items={[]}
        isLoading
        renderCard={() => <div />}
        renderTable={() => <div />}
      />,
    )
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument()
  })

  it('stale refetch: loading with existing items shows overlay, not skeletons', () => {
    const { container } = render(
      <DataSurface
        items={items}
        isLoading
        renderCard={(item) => <div key={item.id}>{item.name}</div>}
        renderTable={() => <div>Table</div>}
      />,
    )
    // Items still visible (stale data)
    expect(screen.getAllByText('Item 1').length).toBeGreaterThanOrEqual(1)
    // Overlay spinner present
    expect(container.querySelector('.animate-spin')).toBeInTheDocument()
    // Opacity applied
    expect(container.querySelector('.opacity-50')).toBeInTheDocument()
  })

  it('empty state when items empty and not loading', () => {
    render(
      <DataSurface
        items={[]}
        emptyState={<div>No data found</div>}
        renderCard={() => <div />}
        renderTable={() => <div />}
      />,
    )
    expect(screen.getByText('No data found')).toBeInTheDocument()
  })

  it('does not show empty state while loading', () => {
    render(
      <DataSurface
        items={[]}
        isLoading
        emptyState={<div>No data</div>}
        renderCard={() => <div />}
        renderTable={() => <div />}
      />,
    )
    expect(screen.queryByText('No data')).not.toBeInTheDocument()
  })

  // --- Toolbar ---
  it('renders toolbar in sticky region', () => {
    const { container } = render(
      <DataSurface
        items={items}
        toolbar={<div data-testid="toolbar">Filters</div>}
        renderCard={(item) => <div key={item.id}>{item.name}</div>}
        renderTable={() => <div>Table</div>}
      />,
    )
    expect(screen.getByTestId('toolbar')).toBeInTheDocument()
    const stickyWrapper = screen.getByTestId('toolbar').parentElement
    expect(stickyWrapper?.className).toContain('sticky')
  })

  // --- Pagination ---
  it('renders pagination when not loading', () => {
    render(
      <DataSurface
        items={items}
        pagination={<div data-testid="pagination">Pages</div>}
        renderCard={(item) => <div key={item.id}>{item.name}</div>}
        renderTable={() => <div>Table</div>}
      />,
    )
    expect(screen.getByTestId('pagination')).toBeInTheDocument()
  })

  it('hides pagination while loading', () => {
    render(
      <DataSurface
        items={[]}
        isLoading
        pagination={<div data-testid="pagination">Pages</div>}
        renderCard={() => <div />}
        renderTable={() => <div />}
      />,
    )
    expect(screen.queryByTestId('pagination')).not.toBeInTheDocument()
  })

  // --- Density ---
  it('compact density uses space-y-3', () => {
    const { container } = render(
      <DataSurface
        items={items}
        density="compact"
        renderCard={(item) => <div key={item.id}>{item.name}</div>}
        renderTable={() => <div>Table</div>}
      />,
    )
    expect(container.querySelector('[aria-label="Data"]')).toHaveClass('space-y-3')
  })

  it('comfortable density uses space-y-4', () => {
    const { container } = render(
      <DataSurface
        items={items}
        density="comfortable"
        renderCard={(item) => <div key={item.id}>{item.name}</div>}
        renderTable={() => <div>Table</div>}
      />,
    )
    expect(container.querySelector('[aria-label="Data"]')).toHaveClass('space-y-4')
  })

  // --- A11y ---
  it('has region role with custom aria-label', () => {
    render(
      <DataSurface
        items={items}
        ariaLabel="Bookings"
        renderCard={(item) => <div key={item.id}>{item.name}</div>}
        renderTable={() => <div>Table</div>}
      />,
    )
    expect(screen.getByRole('region', { name: 'Bookings' })).toBeInTheDocument()
  })

  it('aria-busy true during loading', () => {
    const { container } = render(
      <DataSurface items={[]} isLoading renderCard={() => <div />} renderTable={() => <div />} />,
    )
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument()
  })

  it('aria-busy false when not loading', () => {
    const { container } = render(
      <DataSurface items={items} renderCard={(i) => <div key={i.id} />} renderTable={() => <div />} />,
    )
    expect(container.querySelector('[aria-busy="false"]')).toBeInTheDocument()
  })
})
