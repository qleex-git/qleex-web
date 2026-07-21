import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { SalonMasterFilterBar } from '../SalonMasterFilterBar'

const masters = [
  { id: 'sm1', displayName: 'Анна', avatarUrl: null, bookingCount: 5 },
  { id: 'sm2', displayName: 'Борис', avatarUrl: null, bookingCount: 3 },
  { id: 'sm3', displayName: 'Вера', avatarUrl: null, bookingCount: 0 },
]

describe('SalonMasterFilterBar', () => {
  it('renders "Все" chip and all master chips', () => {
    render(<SalonMasterFilterBar masters={masters} hasUnassigned={false} unassignedCount={0} selectedIds={null} onSelectionChange={vi.fn()} />)
    expect(screen.getByText('Все')).toBeInTheDocument()
    expect(screen.getByText('Анна')).toBeInTheDocument()
    expect(screen.getByText('Борис')).toBeInTheDocument()
    expect(screen.getByText('Вера')).toBeInTheDocument()
  })

  it('renders unassigned chip when hasUnassigned is true', () => {
    render(<SalonMasterFilterBar masters={masters} hasUnassigned={true} unassignedCount={2} selectedIds={null} onSelectionChange={vi.fn()} />)
    expect(screen.getByText(/Нераспр/)).toBeInTheDocument()
  })

  it('hides unassigned chip when hasUnassigned is false', () => {
    render(<SalonMasterFilterBar masters={masters} hasUnassigned={false} unassignedCount={0} selectedIds={null} onSelectionChange={vi.fn()} />)
    expect(screen.queryByText(/Нераспр/)).not.toBeInTheDocument()
  })

  it('"Все" is active when selectedIds is null', () => {
    render(<SalonMasterFilterBar masters={masters} hasUnassigned={false} unassignedCount={0} selectedIds={null} onSelectionChange={vi.fn()} />)
    const allChip = screen.getByText('Все').closest('button')
    expect(allChip?.className).toMatch(/primary|bg-primary/)
  })

  it('clicking a master chip calls onSelectionChange', () => {
    const onChange = vi.fn()
    render(<SalonMasterFilterBar masters={masters} hasUnassigned={false} unassignedCount={0} selectedIds={null} onSelectionChange={onChange} />)
    fireEvent.click(screen.getByText('Анна'))
    expect(onChange).toHaveBeenCalled()
  })

  it('clicking "Все" resets to null (show all)', () => {
    const onChange = vi.fn()
    render(<SalonMasterFilterBar masters={masters} hasUnassigned={false} unassignedCount={0} selectedIds={new Set(['sm1'])} onSelectionChange={onChange} />)
    fireEvent.click(screen.getByText('Все'))
    expect(onChange).toHaveBeenCalledWith(null)
  })

  // M8 — these chips are CONTROLS. A horizontal scroller pushes masters past the
  // right edge with no affordance, so on a phone a salon with 6 masters silently
  // loses half its filters. They must wrap.
  it('wraps master chips instead of scrolling horizontally', () => {
    const { container } = render(
      <SalonMasterFilterBar masters={masters} hasUnassigned={true} unassignedCount={2} selectedIds={null} onSelectionChange={vi.fn()} />,
    )
    const root = container.firstElementChild as HTMLElement
    expect(root.className).not.toMatch(/overflow-x-auto/)
    expect(root.className).toMatch(/flex-wrap/)
  })

  it('chips do not force their own width (no shrink-0 lock)', () => {
    render(<SalonMasterFilterBar masters={masters} hasUnassigned={false} unassignedCount={0} selectedIds={null} onSelectionChange={vi.fn()} />)
    const chip = screen.getByText('Анна').closest('button') as HTMLElement
    expect(chip.className).not.toMatch(/shrink-0/)
  })
})
