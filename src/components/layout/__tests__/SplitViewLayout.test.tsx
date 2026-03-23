import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SplitViewLayout } from '../SplitViewLayout'

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

describe('SplitViewLayout', () => {
  it('renders list in both desktop and mobile regions', () => {
    render(<SplitViewLayout list={<div>List Content</div>} />)
    expect(screen.getAllByText('List Content').length).toBeGreaterThanOrEqual(1)
  })

  it('renders detail content when provided', () => {
    render(
      <SplitViewLayout list={<div>List</div>} detail={<div>Detail Content</div>} />,
    )
    expect(screen.getAllByText('Detail Content').length).toBeGreaterThanOrEqual(1)
  })

  it('renders empty detail placeholder when no detail', () => {
    render(
      <SplitViewLayout list={<div>List</div>} emptyDetail={<div>Select an item</div>} />,
    )
    expect(screen.getByText('Select an item')).toBeInTheDocument()
  })

  it('desktop detail has aria-live="polite"', () => {
    const { container } = render(
      <SplitViewLayout list={<div>List</div>} detail={<div>Detail</div>} />,
    )
    expect(container.querySelector('[aria-live="polite"]')).toBeInTheDocument()
  })

  it('mobile sheet renders when detailOpen', () => {
    render(
      <SplitViewLayout
        list={<div>List</div>}
        detail={<div>Sheet Detail</div>}
        detailOpen={true}
        detailTitle="Item Detail"
      />,
    )
    expect(screen.getAllByText('Sheet Detail').length).toBeGreaterThanOrEqual(1)
  })

  // --- Contract: detailWidthPx applied via inline style ---
  it('applies custom detailWidthPx via grid style', () => {
    const { container } = render(
      <SplitViewLayout
        list={<div>List</div>}
        detail={<div>Detail</div>}
        detailWidthPx={500}
      />,
    )
    const grid = container.querySelector('[style*="500px"]')
    expect(grid).toBeInTheDocument()
  })

  it('defaults to 420px detail width', () => {
    const { container } = render(
      <SplitViewLayout list={<div>List</div>} detail={<div>Detail</div>} />,
    )
    const grid = container.querySelector('[style*="420px"]')
    expect(grid).toBeInTheDocument()
  })

  // --- Contract: selectedId/onSelect accepted ---
  it('accepts selectedId and onSelect props', () => {
    const onSelect = vi.fn()
    render(
      <SplitViewLayout
        list={<div>List</div>}
        selectedId="abc-123"
        onSelect={onSelect}
      />,
    )
    // No crash — props accepted (state managed by page)
    expect(screen.getAllByText('List').length).toBeGreaterThanOrEqual(1)
  })
})
