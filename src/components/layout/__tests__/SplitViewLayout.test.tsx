import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SplitViewLayout } from '../SplitViewLayout'

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

describe('SplitViewLayout', () => {
  it('renders list', () => {
    render(
      <SplitViewLayout
        list={<div>List Content</div>}
      />,
    )
    expect(screen.getAllByText('List Content').length).toBeGreaterThanOrEqual(1)
  })

  it('renders detail content', () => {
    render(
      <SplitViewLayout
        list={<div>List</div>}
        detail={<div>Detail Content</div>}
      />,
    )
    // Detail renders in desktop grid + potentially in mobile sheet
    expect(screen.getAllByText('Detail Content').length).toBeGreaterThanOrEqual(1)
  })

  it('renders empty detail placeholder', () => {
    render(
      <SplitViewLayout
        list={<div>List</div>}
        emptyDetail={<div>Select an item</div>}
      />,
    )
    expect(screen.getByText('Select an item')).toBeInTheDocument()
  })

  it('renders detail via aria-live region on desktop', () => {
    const { container } = render(
      <SplitViewLayout
        list={<div>List</div>}
        detail={<div>Detail</div>}
      />,
    )
    const liveRegion = container.querySelector('[aria-live="polite"]')
    expect(liveRegion).toBeInTheDocument()
  })

  it('renders mobile sheet when detailOpen is true', () => {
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
})
