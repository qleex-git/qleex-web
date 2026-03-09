import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mockMutate = vi.fn()

vi.mock('@/hooks/useTickets', () => ({
  useCreateTicket: () => ({
    mutate: mockMutate,
    isPending: false,
  }),
}))

import { CreateTicketForm } from '../CreateTicketForm'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

describe('CreateTicketForm', () => {
  it('renders scenario chips for booking context', () => {
    render(<CreateTicketForm bookingId="b1" />, { wrapper })
    expect(screen.getByText('Проблема с оплатой')).toBeInTheDocument()
    expect(screen.getByText('Мастер опоздал')).toBeInTheDocument()
    expect(screen.getByText('Качество услуги')).toBeInTheDocument()
  })

  it('renders scenario chips for general context', () => {
    render(<CreateTicketForm />, { wrapper })
    expect(screen.getByText('Вопрос по аккаунту')).toBeInTheDocument()
    expect(screen.getByText('Техническая проблема')).toBeInTheDocument()
  })

  it('selecting scenario shows message input', () => {
    render(<CreateTicketForm />, { wrapper })
    fireEvent.click(screen.getByText('Вопрос по аккаунту'))
    expect(screen.getByTestId('ticket-message')).toBeInTheDocument()
  })

  it('submits form with correct category and type', async () => {
    render(<CreateTicketForm />, { wrapper })
    fireEvent.click(screen.getByText('Техническая проблема'))
    fireEvent.change(screen.getByTestId('ticket-message'), { target: { value: 'Bug found' } })
    fireEvent.click(screen.getByText('Отправить'))

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'GENERAL',
        category: 'TECHNICAL',
        message: 'Bug found',
      }),
      expect.anything(),
    )
  })

  it('auto-generates subject from scenario and booking label', () => {
    render(<CreateTicketForm bookingId="b1" bookingLabel="Маникюр" />, { wrapper })
    fireEvent.click(screen.getByText('Проблема с оплатой'))
    fireEvent.change(screen.getByTestId('ticket-message'), { target: { value: 'Help' } })
    fireEvent.click(screen.getByText('Отправить'))

    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Проблема с оплатой — Маникюр',
      }),
      expect.anything(),
    )
  })

  it('validates message is required', () => {
    render(<CreateTicketForm />, { wrapper })
    fireEvent.click(screen.getByText('Другое'))
    // Submit button should be disabled when message is empty
    expect(screen.getByText('Отправить')).toBeDisabled()
  })
})
