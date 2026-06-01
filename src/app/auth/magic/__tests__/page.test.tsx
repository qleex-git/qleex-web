import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

// ── Mocks ────────────────────────────────────────────────────────────────────
const replace = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }))

const hostContext = { value: 'client' as string }
vi.mock('@/hooks/useHostContext', () => ({ useHostContext: () => hostContext.value }))

const features = { magicLink: true }
vi.mock('@/lib/features', () => ({ isMagicLinkEnabled: () => features.magicLink }))

const verifyMagicLinkToken = vi.fn()
const flowStub = {
  step: 'identifier' as string,
  loading: false,
  verifyMagicLinkToken,
  legalAcceptance: {}, demographics: { birthDate: null },
  setLegalAcceptance: vi.fn(), setBirthDate: vi.fn(), submitConsent: vi.fn(),
  nameValue: '', setNameValue: vi.fn(), setDemographics: vi.fn(), submitName: vi.fn(),
}
vi.mock('@/hooks/useAuthFlow', () => ({ useAuthFlow: () => flowStub }))
// The consent/name step components pull in heavy deps — stub them; this test
// exercises the landing's own logic (hash read, gating, explicit-confirm).
vi.mock('@/components/auth/steps', () => ({
  AuthConsentStep: () => <div>consent</div>,
  AuthNameStep: () => <div>name</div>,
}))
vi.mock('@/components/ui/button', () => ({
  Button: (p: React.ComponentProps<'button'>) => <button {...p} />,
}))

import MagicLinkPage from '../page'

function setHash(hash: string) {
  window.history.replaceState(null, '', '/auth/magic' + hash)
}

describe('MagicLinkPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    hostContext.value = 'client'
    features.magicLink = true
    flowStub.step = 'identifier'
    setHash('')
  })

  it('shows "недоступен" when the flag is off', () => {
    features.magicLink = false
    setHash('#token=abc')
    render(<MagicLinkPage />)
    expect(screen.getByText(/недоступен/i)).toBeInTheDocument()
  })

  it('shows "недоступен" on an admin/support host', () => {
    hostContext.value = 'admin'
    setHash('#token=abc')
    render(<MagicLinkPage />)
    expect(screen.getByText(/недоступен/i)).toBeInTheDocument()
  })

  it('reads the fragment token, strips it from the URL, and requires an explicit confirm', () => {
    setHash('#token=secret-123')
    render(<MagicLinkPage />)
    // token stripped from the address bar (no #token= left)
    expect(window.location.hash).toBe('')
    // explicit confirm — NOT auto-verified
    expect(verifyMagicLinkToken).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /Подтвердить вход/i })).toBeInTheDocument()
  })

  it('verifies with the token only on explicit click', () => {
    verifyMagicLinkToken.mockResolvedValue(undefined)
    setHash('#token=secret-123')
    render(<MagicLinkPage />)
    fireEvent.click(screen.getByRole('button', { name: /Подтвердить вход/i }))
    expect(verifyMagicLinkToken).toHaveBeenCalledWith('secret-123')
  })

  it('shows "Ссылка устарела" when there is no token in the URL', () => {
    setHash('') // no fragment
    render(<MagicLinkPage />)
    expect(screen.getByText(/Ссылка устарела/i)).toBeInTheDocument()
  })
})
