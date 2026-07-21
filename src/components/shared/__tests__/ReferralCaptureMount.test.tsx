import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import React from 'react'
import { useAuthStore } from '@/stores/auth'
import { ApiError } from '@/lib/api-error'
import { readPendingReferralCode, captureReferralCode } from '@/lib/referral-capture'

const mocks = vi.hoisted(() => ({
  claim: vi.fn(),
  referralEnabled: true,
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  referralsApi: { claim: mocks.claim, me: vi.fn() },
}))

vi.mock('@/lib/features', () => ({
  isReferralEnabled: () => mocks.referralEnabled,
}))

vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}))

import { ReferralCaptureMount } from '../ReferralCaptureMount'

function setSearch(search: string) {
  window.history.replaceState({}, '', `/${search}`)
}

function signIn() {
  useAuthStore.setState({
    isAuthenticated: true,
    accessToken: 'at',
    sessionStatus: 'authenticated',
    hydrated: true,
    bootstrapPending: false,
  })
}

function signOut() {
  useAuthStore.setState({
    isAuthenticated: false,
    accessToken: null,
    sessionStatus: 'anonymous',
    hydrated: true,
    bootstrapPending: false,
  })
}

describe('ReferralCaptureMount', () => {
  beforeEach(() => {
    localStorage.clear()
    mocks.claim.mockReset()
    mocks.toastSuccess.mockReset()
    mocks.toastError.mockReset()
    mocks.referralEnabled = true
    signOut()
    setSearch('')
  })

  afterEach(() => {
    signOut()
  })

  it('renders nothing', () => {
    const { container } = render(<ReferralCaptureMount />)
    expect(container).toBeEmptyDOMElement()
  })

  it('captures ?ref from the landing URL while anonymous and does NOT claim yet', async () => {
    setSearch('?ref=ANNA7X')
    render(<ReferralCaptureMount />)
    await waitFor(() => expect(readPendingReferralCode()).toBe('ANNA7X'))
    expect(mocks.claim).not.toHaveBeenCalled()
  })

  it('claims the captured code once the visitor signs in, then clears it', async () => {
    mocks.claim.mockResolvedValue({
      data: { data: { status: 'ATTRIBUTED', friendDiscountLabel: '10%', spendable: true } },
    })
    setSearch('?ref=ANNA7X')
    const { rerender } = render(<ReferralCaptureMount />)
    await waitFor(() => expect(readPendingReferralCode()).toBe('ANNA7X'))

    signIn()
    rerender(<ReferralCaptureMount />)

    await waitFor(() => expect(mocks.claim).toHaveBeenCalledWith('ANNA7X'))
    await waitFor(() => expect(readPendingReferralCode()).toBeNull())
    expect(mocks.claim).toHaveBeenCalledTimes(1)
  })

  it('never promises a discount that cannot be spent — the toast names the payments gate', async () => {
    mocks.claim.mockResolvedValue({
      data: { data: { status: 'ATTRIBUTED', friendDiscountLabel: '10%', spendable: false } },
    })
    captureReferralCode('?ref=ANNA7X')
    signIn()
    render(<ReferralCaptureMount />)

    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalled())
    const message = String(mocks.toastSuccess.mock.calls[0]?.[0] ?? '')
    expect(message).toMatch(/оплат/i)
  })

  it('fails SILENTLY when the backend rejects the claim (existing account)', async () => {
    mocks.claim.mockRejectedValue(new ApiError({ errorCode: 'REFERRAL_WINDOW_EXPIRED', status: 409 }))
    captureReferralCode('?ref=ANNA7X')
    signIn()
    render(<ReferralCaptureMount />)

    await waitFor(() => expect(mocks.claim).toHaveBeenCalled())
    await waitFor(() => expect(readPendingReferralCode()).toBeNull())
    expect(mocks.toastError).not.toHaveBeenCalled()
    expect(mocks.toastSuccess).not.toHaveBeenCalled()
  })

  it('keeps the capture for a later retry on a transient failure', async () => {
    mocks.claim.mockRejectedValue(new Error('Network Error'))
    captureReferralCode('?ref=ANNA7X')
    signIn()
    render(<ReferralCaptureMount />)

    await waitFor(() => expect(mocks.claim).toHaveBeenCalled())
    expect(readPendingReferralCode()).toBe('ANNA7X')
    expect(mocks.toastError).not.toHaveBeenCalled()
  })

  it('is inert when the referral flag is off — no capture, no claim', async () => {
    mocks.referralEnabled = false
    setSearch('?ref=ANNA7X')
    signIn()
    render(<ReferralCaptureMount />)

    await new Promise((r) => setTimeout(r, 0))
    expect(readPendingReferralCode()).toBeNull()
    expect(mocks.claim).not.toHaveBeenCalled()
  })
})
