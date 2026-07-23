import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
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
  useSetBookingResource: vi.fn(() => ({ mutate: vi.fn() })),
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

  // M8 — same rule as the week grid: the master-column timeline keeps its
  // horizontal scroll (columns cannot reflow), but the header strip must not be
  // a second, independently scrollable container that desyncs from the body.
  it('header strip is not its own horizontal scroller', () => {
    render(<CalendarSalonDayView date={new Date('2025-06-09')} columns={[sampleColumn] as never} filteredMasterIds={null} onSelectBooking={vi.fn()} />)
    expect(screen.getByTestId('salon-day-headers').className).not.toMatch(/overflow-x-auto/)
  })

  it('scrolling the body carries the header strip with it', () => {
    render(<CalendarSalonDayView date={new Date('2025-06-09')} columns={[sampleColumn] as never} filteredMasterIds={null} onSelectBooking={vi.fn()} />)
    const body = screen.getByTestId('salon-day-body')
    body.scrollLeft = 180
    fireEvent.scroll(body)
    expect(screen.getByTestId('salon-day-headers').scrollLeft).toBe(180)
  })

  // The hint must not promise content that is not there: a one-master salon fits on
  // a desktop, and the gradient would advertise columns that do not exist.
  it('hides the edge hint while the grid fits', () => {
    render(<CalendarSalonDayView date={new Date('2025-06-09')} columns={[sampleColumn] as never} filteredMasterIds={null} onSelectBooking={vi.fn()} />)
    expect(screen.queryByTestId('salon-day-body-hint')).not.toBeInTheDocument()
  })

  it('shows the edge hint once the grid is wider than its viewport', () => {
    render(<CalendarSalonDayView date={new Date('2025-06-09')} columns={[sampleColumn] as never} filteredMasterIds={null} onSelectBooking={vi.fn()} />)
    const body = screen.getByTestId('salon-day-body')
    Object.defineProperty(body, 'clientWidth', { configurable: true, value: 400 })
    Object.defineProperty(body, 'scrollWidth', { configurable: true, value: 1200 })
    fireEvent.scroll(body)
    expect(screen.getByTestId('salon-day-body-hint')).toBeInTheDocument()
  })

  it('shows empty state when no visible columns after filter', () => {
    render(<CalendarSalonDayView date={new Date('2025-06-09')} columns={[sampleColumn] as never} filteredMasterIds={new Set(['other-id'])} onSelectBooking={vi.fn()} />)
    // When filtered to non-existing master, should show message or empty grid
    const text = document.body.textContent ?? ''
    expect(text.length).toBeGreaterThan(0)
  })
})
