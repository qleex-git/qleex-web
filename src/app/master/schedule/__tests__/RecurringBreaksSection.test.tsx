import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

const h = vi.hoisted(() => ({
  createMutate: vi.fn(),
  deleteMutate: vi.fn(),
  state: { breaks: [] as Array<{ id: string; dayOfWeek: string; startTime: string; endTime: string }> },
}))

vi.mock('@/hooks/useRecurringBreaks', () => ({
  useRecurringBreaks: () => ({ data: h.state.breaks, isLoading: false }),
  useCreateRecurringBreak: () => ({ mutate: h.createMutate, isPending: false }),
  useDeleteRecurringBreak: () => ({ mutate: h.deleteMutate, isPending: false }),
}))

import { RecurringBreaksSection } from '../RecurringBreaksSection'

beforeEach(() => {
  vi.clearAllMocks()
  h.state.breaks = []
})

describe('RecurringBreaksSection', () => {
  it('lists an existing break with its window (HH:mm) and a delete control', () => {
    h.state.breaks = [{ id: 'b1', dayOfWeek: 'MONDAY', startTime: '13:00:00', endTime: '14:00:00' }]
    render(<RecurringBreaksSection />)
    expect(screen.getByText('13:00–14:00')).toBeInTheDocument() // seconds trimmed
    expect(screen.getByRole('button', { name: 'Удалить перерыв' })).toBeInTheDocument()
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

  it('deletes a break by id', () => {
    h.state.breaks = [{ id: 'b1', dayOfWeek: 'MONDAY', startTime: '13:00', endTime: '14:00' }]
    render(<RecurringBreaksSection />)
    fireEvent.click(screen.getByRole('button', { name: 'Удалить перерыв' }))
    expect(h.deleteMutate).toHaveBeenCalledWith('b1')
  })

  it('disables Добавить until a weekday is picked', () => {
    render(<RecurringBreaksSection />)
    expect(screen.getByRole('button', { name: /Добавить/ })).toBeDisabled()
  })
})
