import { describe, it, expect, vi, afterAll } from 'vitest'
import { render, fireEvent } from '@testing-library/react'
import React from 'react'

// CalendarSalonWeekView may use its own internal grid rendering, not CalendarTimeGrid directly
// We mock at a higher level — just ensure it doesn't crash on render

// Desktop by default; the M8 block below flips it to exercise the mobile week grid,
// which CalendarSalonWeekView renders INSTEAD of the desktop one (not alongside).
const viewport = { isDesktop: true }
vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => viewport.isDesktop,
}))

import { CalendarSalonWeekView } from '../CalendarSalonWeekView'

const sampleColumn = {
  masterId: 'sm1',
  displayName: 'Анна',
  avatarUrl: null,
  isUnassigned: false,
  bookings: [],
  schedule: [{ dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '18:00' }],
}

describe('CalendarSalonWeekView', () => {
  it('renders without crashing', () => {
    const { container } = render(<CalendarSalonWeekView date={new Date('2025-06-09')} columns={[sampleColumn] as never} filteredMasterIds={null} onSelectBooking={vi.fn()} />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders with empty columns', () => {
    const { container } = render(<CalendarSalonWeekView date={new Date('2025-06-09')} columns={[]} filteredMasterIds={null} onSelectBooking={vi.fn()} />)
    expect(container.firstChild).toBeTruthy()
  })

  it('applies master filter without crash', () => {
    const columns = [
      { ...sampleColumn, masterId: 'sm1' },
      { ...sampleColumn, masterId: 'sm2', displayName: 'Борис' },
    ]
    const { container } = render(<CalendarSalonWeekView date={new Date('2025-06-09')} columns={columns as never} filteredMasterIds={new Set(['sm1'])} onSelectBooking={vi.fn()} />)
    expect(container.firstChild).toBeTruthy()
  })

  // M8 — a 7-day × N-master timeline cannot reflow, so its horizontal scroll stays.
  // What must NOT stay is a SECOND, independent scroller on the day-header strip:
  // two scrollers desync, and the headers then label the wrong columns. One
  // scroller (the body) drives; the header follows.
  describe.each([
    [true, 'salon-week-headers', 'salon-week-body'],
    [false, 'mobile-week-headers', 'mobile-week-body'],
  ])('week grid (desktop=%s)', (isDesktop, headersId, bodyId) => {
    function renderView() {
      viewport.isDesktop = isDesktop
      return render(
        <CalendarSalonWeekView date={new Date('2025-06-09')} columns={[sampleColumn] as never} filteredMasterIds={null} onSelectBooking={vi.fn()} />,
      )
    }

    it('header strip is not its own horizontal scroller', () => {
      const { getByTestId } = renderView()
      expect(getByTestId(headersId).className).not.toMatch(/overflow-x-auto/)
    })

    it('scrolling the body carries the header strip with it', () => {
      const { getByTestId } = renderView()
      const body = getByTestId(bodyId)
      const headers = getByTestId(headersId)
      body.scrollLeft = 240
      fireEvent.scroll(body)
      expect(headers.scrollLeft).toBe(240)
    })

    // The hint must not promise content that is not there: the salon grids are sized
    // by master count, so a one-master salon fits on a desktop with nothing to scroll to.
    it('hides the edge hint while the grid fits', () => {
      const { queryByTestId } = renderView()
      expect(queryByTestId(`${bodyId}-hint`)).not.toBeInTheDocument()
    })

    it('shows the edge hint once the grid is wider than its viewport', () => {
      const { getByTestId, queryByTestId } = renderView()
      const body = getByTestId(bodyId)
      Object.defineProperty(body, 'clientWidth', { configurable: true, value: 400 })
      Object.defineProperty(body, 'scrollWidth', { configurable: true, value: 1200 })
      fireEvent.scroll(body)
      expect(getByTestId(`${bodyId}-hint`)).toBeInTheDocument()

      // …and retracts it again when the overflow goes away.
      Object.defineProperty(body, 'scrollWidth', { configurable: true, value: 400 })
      fireEvent.scroll(body)
      expect(queryByTestId(`${bodyId}-hint`)).not.toBeInTheDocument()
    })

    afterAll(() => { viewport.isDesktop = true })
  })
})
