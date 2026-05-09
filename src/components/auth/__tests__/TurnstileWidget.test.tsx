import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render } from '@testing-library/react'
import React from 'react'

import { TurnstileWidget } from '../TurnstileWidget'
import { TurnstileActions } from '@/lib/turnstile-actions'

describe('TurnstileWidget', () => {
  beforeEach(() => {
    // Clear env var mock
    delete (process.env as Record<string, unknown>).NEXT_PUBLIC_TURNSTILE_SITE_KEY
  })

  it('returns null when no SITE_KEY configured', () => {
    const { container } = render(
      <TurnstileWidget
        onSuccess={vi.fn()}
        onExpire={vi.fn()}
        action={TurnstileActions.PHONE_OTP_REQUEST}
      />,
    )
    expect(container.firstChild).toBeNull()
  })

  // Note: NEXT_PUBLIC_* env vars are baked at build time by Next.js bundler.
  // Setting process.env at runtime in vitest doesn't affect the component's check.
  // The SITE_KEY=set case is covered by E2E tests with actual Turnstile config.
})
