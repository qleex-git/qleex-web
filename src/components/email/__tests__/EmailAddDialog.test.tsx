import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import axios from 'axios'
import { EmailAddDialog } from '../EmailAddDialog'

const mocks = vi.hoisted(() => ({
  requestAdd: vi.fn(),
  verifyAdd: vi.fn(),
}))

vi.mock('@/lib/api/email', () => ({
  emailApi: {
    requestAdd: mocks.requestAdd,
    verifyAdd: mocks.verifyAdd,
  },
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const noopOpenChange = vi.fn()

function renderOpen(props: Partial<React.ComponentProps<typeof EmailAddDialog>> = {}) {
  const onOpenChange = props.onOpenChange ?? noopOpenChange
  render(
    <EmailAddDialog open onOpenChange={onOpenChange} {...props} />,
    { wrapper },
  )
}

describe('EmailAddDialog', () => {
  beforeEach(() => {
    mocks.requestAdd.mockReset()
    mocks.verifyAdd.mockReset()
    noopOpenChange.mockReset()
  })

  it('renders MISSING copy by default', () => {
    renderOpen()
    expect(screen.getByText('Добавьте email')).toBeInTheDocument()
    expect(screen.getByTestId('email-add-input')).toBeInTheDocument()
  })

  it('switches to SUPPRESSED copy when reason="SUPPRESSED"', () => {
    renderOpen({ reason: 'SUPPRESSED' })
    expect(screen.getByText('Этот email больше не работает')).toBeInTheDocument()
  })

  it('rejects invalid email locally without calling backend', async () => {
    const user = userEvent.setup()
    renderOpen()
    await user.type(screen.getByTestId('email-add-input'), 'not-an-email')
    await user.click(screen.getByTestId('email-add-submit'))
    expect(screen.getByText('Введите корректный email')).toBeInTheDocument()
    expect(mocks.requestAdd).not.toHaveBeenCalled()
  })

  it('associates the email error with the input via aria-describedby', async () => {
    const user = userEvent.setup()
    renderOpen()
    const input = screen.getByTestId('email-add-input')
    // Clean state: no error → no invalid/describedby noise.
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input).not.toHaveAttribute('aria-describedby')

    await user.type(input, 'not-an-email')
    await user.click(screen.getByTestId('email-add-submit'))

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Введите корректный email')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    // The point of the exercise: the control POINTS at the message node.
    expect(input.getAttribute('aria-describedby')).toBe(alert.id)
    expect(alert.id).toBeTruthy()
  })

  it('progresses to OTP step on successful requestAdd', async () => {
    mocks.requestAdd.mockResolvedValueOnce({ data: { success: true } })
    const user = userEvent.setup()
    renderOpen()
    await user.type(screen.getByTestId('email-add-input'), 'alice@example.com')
    await user.click(screen.getByTestId('email-add-submit'))
    await waitFor(() => expect(screen.getByTestId('email-add-code-input')).toBeInTheDocument())
    // Boolean-gate pattern: when NEXT_PUBLIC_TURNSTILE_SITE_KEY is unset (test env),
    // TURNSTILE_ENABLED=false short-circuits the gate — token stays null. Pin it so a
    // regression that re-introduces the sentinel string (or accidentally sends an
    // empty string) fails this test loudly.
    expect(mocks.requestAdd).toHaveBeenCalledWith('alice@example.com', null)
  })

  it('honeypot fill — short-circuits without calling backend (silent success)', async () => {
    const user = userEvent.setup()
    renderOpen()
    // Honeypot is positioned off-screen so userEvent.type can't reach it via tab.
    // Set value programmatically via fireEvent-like change.
    const honeypot = screen.getByTestId('email-add-honeypot') as HTMLInputElement
    await user.type(screen.getByTestId('email-add-input'), 'alice@example.com')
    // Simulate a bot fill — using userEvent.type bypasses the off-screen guard
    // because jsdom doesn't enforce visibility. That mirrors a bot's behaviour.
    await user.type(honeypot, 'http://spam')
    await user.click(screen.getByTestId('email-add-submit'))
    expect(mocks.requestAdd).not.toHaveBeenCalled()
  })

  it('verifyAdd success — closes dialog and fires onVerified', async () => {
    mocks.requestAdd.mockResolvedValueOnce({ data: { success: true } })
    mocks.verifyAdd.mockResolvedValueOnce({ data: { success: true } })
    const onOpenChange = vi.fn()
    const onVerified = vi.fn()
    const user = userEvent.setup()
    renderOpen({ onOpenChange, onVerified })

    await user.type(screen.getByTestId('email-add-input'), 'alice@example.com')
    await user.click(screen.getByTestId('email-add-submit'))
    await waitFor(() => expect(screen.getByTestId('email-add-code-input')).toBeInTheDocument())
    await user.type(screen.getByTestId('email-add-code-input'), '123456')
    await user.click(screen.getByTestId('email-add-verify-submit'))

    await waitFor(() => expect(mocks.verifyAdd).toHaveBeenCalledWith('alice@example.com', '123456'))
    expect(onVerified).toHaveBeenCalled()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('verify-add failure — surfaces backend error inline', async () => {
    mocks.requestAdd.mockResolvedValueOnce({ data: { success: true } })
    const error = new axios.AxiosError('Bad code', undefined, undefined, undefined, {
      status: 409,
      data: { success: false, error: 'Неверный код', errorCode: 'OTP_MAX_ATTEMPTS' },
    } as unknown as never)
    mocks.verifyAdd.mockRejectedValueOnce(error)

    const user = userEvent.setup()
    renderOpen()

    await user.type(screen.getByTestId('email-add-input'), 'alice@example.com')
    await user.click(screen.getByTestId('email-add-submit'))
    await waitFor(() => expect(screen.getByTestId('email-add-code-input')).toBeInTheDocument())
    await user.type(screen.getByTestId('email-add-code-input'), '654321')
    await user.click(screen.getByTestId('email-add-verify-submit'))

    await waitFor(() => expect(screen.getByText('Неверный код')).toBeInTheDocument())
  })
})
