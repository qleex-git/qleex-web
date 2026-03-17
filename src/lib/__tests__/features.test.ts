import { describe, it, expect, vi, afterEach } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

async function loadFeatures() {
  return await import('../features')
}

describe('isFullCardEnabled', () => {
  it('returns false by default (no env var)', async () => {
    const { isFullCardEnabled } = await loadFeatures()
    expect(isFullCardEnabled()).toBe(false)
  })

  it('returns true when NEXT_PUBLIC_FULL_CARD_ENABLED=true', async () => {
    vi.stubEnv('NEXT_PUBLIC_FULL_CARD_ENABLED', 'true')
    const { isFullCardEnabled } = await loadFeatures()
    expect(isFullCardEnabled()).toBe(true)
  })

  it('returns false for "false"', async () => {
    vi.stubEnv('NEXT_PUBLIC_FULL_CARD_ENABLED', 'false')
    const { isFullCardEnabled } = await loadFeatures()
    expect(isFullCardEnabled()).toBe(false)
  })

  it('returns false for "1"', async () => {
    vi.stubEnv('NEXT_PUBLIC_FULL_CARD_ENABLED', '1')
    const { isFullCardEnabled } = await loadFeatures()
    expect(isFullCardEnabled()).toBe(false)
  })
})

describe('canSelectPaymentMode', () => {
  it('reflects isFullCardEnabled', async () => {
    vi.stubEnv('NEXT_PUBLIC_FULL_CARD_ENABLED', 'true')
    const { canSelectPaymentMode } = await loadFeatures()
    expect(canSelectPaymentMode()).toBe(true)
  })
})

describe('getDefaultPaymentMode', () => {
  it('returns FULL_CARD when flag on', async () => {
    vi.stubEnv('NEXT_PUBLIC_FULL_CARD_ENABLED', 'true')
    const { getDefaultPaymentMode } = await loadFeatures()
    expect(getDefaultPaymentMode()).toBe('FULL_CARD')
  })

  it('returns DEPOSIT_PLUS_CASH when flag off', async () => {
    vi.stubEnv('NEXT_PUBLIC_FULL_CARD_ENABLED', 'false')
    const { getDefaultPaymentMode } = await loadFeatures()
    expect(getDefaultPaymentMode()).toBe('DEPOSIT_PLUS_CASH')
  })

  it('returns DEPOSIT_PLUS_CASH when env var not set', async () => {
    const { getDefaultPaymentMode } = await loadFeatures()
    expect(getDefaultPaymentMode()).toBe('DEPOSIT_PLUS_CASH')
  })
})
