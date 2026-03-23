import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { DataSurface } from '../DataSurface'

const items = [
  { id: 1, name: 'Item 1' },
  { id: 2, name: 'Item 2' },
]

describe('DataSurface', () => {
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

  it('renders loading skeletons', () => {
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

  it('renders empty state when items array is empty and not loading', () => {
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

  it('renders toolbar', () => {
    render(
      <DataSurface
        items={items}
        toolbar={<div data-testid="toolbar">Filters</div>}
        renderCard={(item) => <div key={item.id}>{item.name}</div>}
        renderTable={() => <div>Table</div>}
      />,
    )
    expect(screen.getByTestId('toolbar')).toBeInTheDocument()
  })

  it('renders pagination', () => {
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

  it('applies compact density', () => {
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

  it('renders error state', () => {
    render(
      <DataSurface
        items={[]}
        errorState={<div>Error occurred</div>}
        renderCard={() => <div />}
        renderTable={() => <div />}
      />,
    )
    expect(screen.getByText('Error occurred')).toBeInTheDocument()
  })

  it('has region role with aria-label', () => {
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
})
