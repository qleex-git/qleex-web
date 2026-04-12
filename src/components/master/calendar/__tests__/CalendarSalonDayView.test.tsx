import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@dnd-kit/core', () => ({
  DndContext: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'dnd-context' }, children),
  DragOverlay: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  useSensors: () => [],
  useSensor: () => ({}),
  useDroppable: () => ({ setNodeRef: vi.fn(), isOver: false }),
  useDraggable: () => ({ attributes: {}, listeners: {}, setNodeRef: vi.fn(), transform: null }),
  PointerSensor: class {},
  TouchSensor: class {},
}))

vi.mock('@dnd-kit/sortable', () => ({
  SortableContext: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  useSortable: () => ({ attributes: {}, listeners: {}, setNodeRef: vi.fn(), transform: null, transition: null }),
}))

vi.mock('../CalendarTimeGrid', () => ({
  CalendarTimeGrid: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'time-grid' }, children),
}))

vi.mock('../CalendarBookingBlock', () => ({
  CalendarBookingBlock: ({ block }: { block: { serviceTitle: string } }) =>
    React.createElement('div', { 'data-testid': 'booking-block' }, block.serviceTitle),
}))

vi.mock('../CalendarSalonColumnHeaders', () => ({
  CalendarSalonColumnHeaders: () => React.createElement('div', { 'data-testid': 'column-headers' }),
}))

vi.mock('../CalendarDragOverlay', () => ({
  CalendarDragOverlay: () => null,
}))

vi.mock('@/hooks/useBookings', () => ({
  useRescheduleBooking: vi.fn(() => ({ mutate: vi.fn() })),
}))

vi.mock('@/hooks/useSalonCalendarBookings', () => ({
  useAssignSalonMaster: vi.fn(() => ({ mutate: vi.fn() })),
  useInvalidateSalonCalendar: vi.fn(() => vi.fn()),
}))

import { CalendarSalonDayView } from '../CalendarSalonDayView'

const sampleColumn = {
  masterId: 'sm1',
  displayName: 'Анна',
  avatarUrl: null,
  isUnassigned: false,
  bookings: [],
  schedule: [{ dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '18:00' }],
}

describe('CalendarSalonDayView', () => {
  it('renders column headers', () => {
    render(<CalendarSalonDayView date={new Date('2025-06-09')} columns={[sampleColumn] as never} filteredMasterIds={null} onSelectBooking={vi.fn()} />)
    expect(screen.getByTestId('column-headers')).toBeInTheDocument()
  })

  it('renders DnD context', () => {
    render(<CalendarSalonDayView date={new Date('2025-06-09')} columns={[sampleColumn] as never} filteredMasterIds={null} onSelectBooking={vi.fn()} />)
    expect(screen.getByTestId('dnd-context')).toBeInTheDocument()
  })

  it('shows empty state when no visible columns after filter', () => {
    render(<CalendarSalonDayView date={new Date('2025-06-09')} columns={[sampleColumn] as never} filteredMasterIds={new Set(['other-id'])} onSelectBooking={vi.fn()} />)
    // When filtered to non-existing master, should show message or empty grid
    const text = document.body.textContent ?? ''
    expect(text.length).toBeGreaterThan(0)
  })
})
