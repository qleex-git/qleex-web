import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import React from 'react'

const h = vi.hoisted(() => ({
  createMutate: vi.fn(),
  deleteMutate: vi.fn(),
  refetch: vi.fn(),
  state: {
    breaks: [] as Array<{ id: string; dayOfWeek: string; startTime: string; endTime: string }>,
    isLoading: false,
    isError: false,
  },
}))

vi.mock('@/hooks/useRecurringBreaks', () => ({
  useRecurringBreaks: () => ({
    data: h.state.breaks,
    isLoading: h.state.isLoading,
    isError: h.state.isError,
    isFetching: false,
    refetch: h.refetch,
  }),
  useCreateRecurringBreak: () => ({ mutate: h.createMutate, isPending: false }),
  useDeleteRecurringBreak: () => ({ mutate: h.deleteMutate, isPending: false }),
}))

import { RecurringBreaksSection } from '../RecurringBreaksSection'

beforeEach(() => {
  vi.clearAllMocks()
  h.state.breaks = []
  h.state.isLoading = false
  h.state.isError = false
})

describe('RecurringBreaksSection', () => {
  it('lists an existing break with its window (HH:mm) and a delete control', () => {
    h.state.breaks = [{ id: 'b1', dayOfWeek: 'MONDAY', startTime: '13:00:00', endTime: '14:00:00' }]
    render(<RecurringBreaksSection />)
    expect(screen.getByText('13:00–14:00')).toBeInTheDocument() // seconds trimmed
    expect(screen.getByRole('button', { name: /Удалить перерыв Пн 13:00–14:00/ })).toBeInTheDocument()
  })

  it('creates a break for the selected weekday with the chosen window and HH:mm times', () => {
    render(<RecurringBreaksSection />)
    fireEvent.click(screen.getByRole('button', { name: 'Пн' })) // toggle Monday chip
    fireEvent.click(screen.getByRole('button', { name: /Добавить/ }))
    expect(h.createMutate).toHaveBeenCalledTimes(1)
    expect(h.createMutate.mock.calls[0]![0]).toEqual({
      daysOfWeek: ['MONDAY'],
      startTime: '13:00',
      endTime: '14:00',
    })
  })

  /**
   * Deleting a break OPENS that time for booking. It used to fire instantly with
   * no confirmation and no way back; now it is deferred behind a 5s undo window
   * (the `useDeferredCancel` shape), so the DELETE must NOT have gone out yet.
   */
  it('defers the delete behind an undo window instead of firing it immediately', () => {
    vi.useFakeTimers()
    h.state.breaks = [{ id: 'b1', dayOfWeek: 'MONDAY', startTime: '13:00', endTime: '14:00' }]
    render(<RecurringBreaksSection />)
    fireEvent.click(screen.getByRole('button', { name: /Удалить перерыв/ }))

    expect(h.deleteMutate).not.toHaveBeenCalled()
    expect(screen.queryByText('13:00–14:00')).not.toBeInTheDocument() // optimistically hidden

    act(() => { vi.advanceTimersByTime(5000) })
    expect(h.deleteMutate).toHaveBeenCalledWith('b1', expect.objectContaining({ onError: expect.any(Function) }))
    vi.useRealTimers()
  })

  /**
   * The optimistic hide is a PROMISE about server state. If the deferred DELETE
   * comes back 409/500 the break is still on the server — the row must come back,
   * or the master reads a booked window as free. A toast alone (the hook's «Не
   * удалось удалить перерыв») next to a row that stayed hidden is worse than no
   * optimism at all: it confirms and denies the same action at once.
   */
  it('restores the hidden row when the deferred DELETE fails', () => {
    vi.useFakeTimers()
    h.deleteMutate.mockImplementation((_id: string, opts?: { onError?: (e: unknown) => void }) => {
      opts?.onError?.(new Error('409'))
    })
    h.state.breaks = [{ id: 'b1', dayOfWeek: 'MONDAY', startTime: '13:00', endTime: '14:00' }]
    render(<RecurringBreaksSection />)
    fireEvent.click(screen.getByRole('button', { name: /Удалить перерыв/ }))
    expect(screen.queryByText('13:00–14:00')).not.toBeInTheDocument()

    act(() => { vi.advanceTimersByTime(5000) })

    expect(h.deleteMutate).toHaveBeenCalledTimes(1)
    // Back on screen — the window is blocked on the server, so it must read blocked here.
    expect(screen.getByText('13:00–14:00')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Удалить перерыв Пн 13:00–14:00/ })).toBeInTheDocument()
    vi.useRealTimers()
  })

  describe('thin states — the section used to render NOTHING for all three', () => {
    it('shows a skeleton while loading, never a bare «нет перерывов»', () => {
      h.state.isLoading = true
      render(<RecurringBreaksSection />)
      expect(screen.getByTestId('recurring-breaks-loading')).toBeInTheDocument()
      expect(screen.queryByTestId('recurring-breaks-empty')).not.toBeInTheDocument()
    })

    it('shows an announced error with a retry when the list fails to load', () => {
      h.state.isError = true
      render(<RecurringBreaksSection />)
      const error = screen.getByTestId('recurring-breaks-error')
      expect(error).toHaveAttribute('role', 'alert')
      fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
      expect(h.refetch).toHaveBeenCalled()
    })

    it('says «Перерывов пока нет» in words when the list is genuinely empty', () => {
      render(<RecurringBreaksSection />)
      expect(screen.getByTestId('recurring-breaks-empty')).toHaveTextContent('Перерывов пока нет')
    })
  })

  it('uses the shared 24h TimeInput, not the banned native picker', () => {
    const { container } = render(<RecurringBreaksSection />)
    expect(container.querySelector('input[type="time"]')).toBeNull()
    expect(screen.getByLabelText(/Начало перерыва — часы/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Конец перерыва — минуты/)).toBeInTheDocument()
  })

  it('disables Добавить until a weekday is picked', () => {
    render(<RecurringBreaksSection />)
    expect(screen.getByRole('button', { name: /Добавить/ })).toBeDisabled()
  })
})
