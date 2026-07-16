import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('@/lib/api/mfa', () => ({
  mfaApi: {
    listCredentials: vi.fn(() => Promise.resolve({ data: { data: [] } })),
    registerOptions: vi.fn(() => Promise.resolve({ data: { data: JSON.stringify({ publicKey: { challenge: 'x' } }) } })),
    registerVerify: vi.fn(() => Promise.resolve({ data: { data: null } })),
    removeCredential: vi.fn(),
    regenerateRecoveryCodes: vi.fn(() => Promise.resolve({ data: { data: ['aaaa-bbbb', 'cccc-dddd'] } })),
  },
}))
vi.mock('@simplewebauthn/browser', () => ({
  startRegistration: vi.fn(() => Promise.resolve({ id: 'cred', response: {} })),
}))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({ isAuthenticated: true }) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }))
// Step-up is exercised in StepUpModal's own tests; here it's a pass-through so we test the page's
// own remove/regenerate logic (which is gated behind runWithStepUp on the backend in Phase 2a).
vi.mock('@/hooks/useStepUp', () => ({
  useStepUp: () => ({
    modalOpen: false,
    setModalOpen: vi.fn(),
    handlePassed: vi.fn(),
    runWithStepUp: (fn: () => unknown) => { void fn() },
  }),
}))

import MfaSetupPage from '../page'
import { mfaApi } from '@/lib/api/mfa'

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})

describe('MfaSetupPage', () => {
  it('adds a passkey: options → startRegistration → verify', async () => {
    render(<MfaSetupPage />)
    fireEvent.click(screen.getByText('Добавить passkey'))

    await waitFor(() => expect(mfaApi.registerOptions).toHaveBeenCalled())
    await waitFor(() => expect(mfaApi.registerVerify).toHaveBeenCalled())
  })

  it('reveals one-time recovery codes on generate', async () => {
    render(<MfaSetupPage />)
    fireEvent.click(screen.getByText('Сгенерировать коды'))

    // Destructive action now confirms via the shared AlertDialog instead of window.confirm.
    const confirmBtn = await screen.findByRole('button', { name: 'Сгенерировать' })
    fireEvent.click(confirmBtn)

    await waitFor(() => expect(mfaApi.regenerateRecoveryCodes).toHaveBeenCalled())
    await waitFor(() => expect(screen.getByText('aaaa-bbbb')).toBeInTheDocument())
  })
})
