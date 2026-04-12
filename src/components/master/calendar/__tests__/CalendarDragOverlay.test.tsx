import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@dnd-kit/core', () => ({
  DragOverlay: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'drag-overlay' }, children),
}))

import { CalendarDragOverlay } from '../CalendarDragOverlay'

describe('CalendarDragOverlay', () => {
  it('renders empty overlay when activeBlock is null', () => {
    render(<CalendarDragOverlay activeBlock={null} heightPx={60} />)
    const overlay = screen.getByTestId('drag-overlay')
    // Should be empty (no service title inside)
    expect(overlay.textContent).toBe('')
  })

  it('renders service title and client when activeBlock provided', () => {
    const block = {
      id: 'b1', bookingId: 'bk1',
      serviceTitle: 'Стрижка',
      clientName: 'Анна',
      startsAt: new Date('2025-06-15T10:00:00Z'),
      endsAt: new Date('2025-06-15T11:00:00Z'),
      status: 'CONFIRMED',
      top: 0, height: 60, column: 0,
    }
    render(<CalendarDragOverlay activeBlock={block as never} heightPx={60} />)
    expect(screen.getByText('Стрижка')).toBeInTheDocument()
  })
})
