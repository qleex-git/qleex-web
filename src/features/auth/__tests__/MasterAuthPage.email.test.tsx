// Regression suite for the reported bug (2026-07-27): a master opened
// master.qleex.com inside the Telegram in-app browser, typed a perfectly valid
// address, and the «Получить код» CTA never lit up — the keyboard suggestion
// had appended a trailing space, which the old raw-value regex rejected, and
// the page rendered no error at all.
//
// These tests pin BOTH halves of the fix: the CTA must enable on a dirty-but-
// recoverable address, and a genuinely malformed one must say so out loud
// instead of leaving a dead button.

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('@/lib/api', () => ({
  authApi: {
    requestEmailOtp: vi.fn(() => Promise.resolve({ data: { data: {} } })),
    verifyEmailOtp: vi.fn(),
    whoami: vi.fn(),
    updateMe: vi.fn(),
    completeRegistration: vi.fn(),
    requestMagicLink: vi.fn(),
  },
}))
vi.mock('@/lib/auth-session', () => ({ createSession: vi.fn(() => Promise.resolve()) }))
vi.mock('@/stores/auth', () => {
  const store = () => ({ setTokens: vi.fn(), setUser: vi.fn(), logout: vi.fn() })
  store.getState = () => ({ user: null })
  return { useAuthStore: store }
})
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }))
vi.mock('@/components/auth/CaptchaWidget', () => ({ CaptchaWidget: () => null }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

import { MasterAuthPage } from '../MasterAuthPage'
import { authApi } from '@/lib/api'

const NBSP = '\u00A0'
const ZWSP = '\u200B'

function renderPage() {
  render(<MasterAuthPage registrationContext="MASTER" returnTo="/master" />)
  return {
    input: screen.getByLabelText('Email'),
    cta: screen.getByRole('button', { name: 'Получить код' }),
  }
}

beforeEach(() => vi.clearAllMocks())

describe('MasterAuthPage — email CTA never dead-locks on a recoverable address', () => {
  it('starts disabled on an empty field', () => {
    const { cta } = renderPage()
    expect(cta).toBeDisabled()
  })

  it.each([
    ['trailing space from a keyboard suggestion', 'master@gmail.com '],
    ['leading space from a paste', ' master@gmail.com'],
    ['NBSP inside the address', `master@gmail${NBSP}.com`],
    ['zero-width char from an in-app browser', `master${ZWSP}@gmail.com`],
    ['a mailto: prefix', 'mailto:master@gmail.com'],
  ])('enables the CTA despite %s', (_label, typed) => {
    const { input, cta } = renderPage()
    fireEvent.change(input, { target: { value: typed } })
    expect(cta).toBeEnabled()
  })

  it('sends the CLEANED address to the API, not what was typed', async () => {
    const { input, cta } = renderPage()
    fireEvent.change(input, { target: { value: ' master@gmail.com ' } })
    fireEvent.click(cta)
    await waitFor(() =>
      expect(vi.mocked(authApi.requestEmailOtp)).toHaveBeenCalledWith('master@gmail.com', null),
    )
  })

  it('shows the cleaned value in the field so the user sees what will be sent', () => {
    const { input } = renderPage()
    fireEvent.change(input, { target: { value: 'master@gmail.com ' } })
    expect((input as HTMLInputElement).value).toBe('master@gmail.com')
  })

  it('explains a genuinely malformed address instead of leaving a dead button', () => {
    const { input, cta } = renderPage()
    fireEvent.change(input, { target: { value: 'master@gmail' } })
    expect(cta).toBeDisabled()
    expect(screen.getByText(/Введите адрес целиком/)).toBeInTheDocument()
  })

  it('stays silent while the field is empty', () => {
    renderPage()
    expect(screen.queryByText(/Введите адрес целиком/)).not.toBeInTheDocument()
  })
})
