import { describe, it, expect, afterEach } from 'vitest'
import { getCaptchaProvider, isCaptchaEnabled } from '../captcha'

describe('captcha provider selection', () => {
  const orig = process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER
  afterEach(() => {
    if (orig === undefined) delete process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER
    else process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER = orig
  })

  it('defaults to none (fail-safe) when unset', () => {
    delete process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER
    expect(getCaptchaProvider()).toBe('none')
    expect(isCaptchaEnabled()).toBe(false)
  })

  it('parses yandex', () => {
    process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER = 'yandex'
    expect(getCaptchaProvider()).toBe('yandex')
    expect(isCaptchaEnabled()).toBe(true)
  })

  it('parses turnstile case-insensitively', () => {
    process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER = 'TURNSTILE'
    expect(getCaptchaProvider()).toBe('turnstile')
    expect(isCaptchaEnabled()).toBe(true)
  })

  it('falls back to none for unknown values (no accidental enable)', () => {
    process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER = 'recaptcha'
    expect(getCaptchaProvider()).toBe('none')
    expect(isCaptchaEnabled()).toBe(false)
  })
})
