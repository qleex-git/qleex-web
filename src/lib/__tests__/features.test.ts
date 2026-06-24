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

describe('isPhoneAuthEnabled', () => {
  // Default OFF — phone-auth UI must NEVER render unless the flag is
  // explicitly set to the exact string "true". Any other value (typo, blank,
  // legacy "1", "yes", or absent env var) keeps it off — defense against
  // accidental re-enable.
  it('returns false by default (no env var)', async () => {
    const { isPhoneAuthEnabled } = await loadFeatures()
    expect(isPhoneAuthEnabled()).toBe(false)
  })

  it('returns true only when NEXT_PUBLIC_PHONE_AUTH_ENABLED is exactly "true"', async () => {
    vi.stubEnv('NEXT_PUBLIC_PHONE_AUTH_ENABLED', 'true')
    const { isPhoneAuthEnabled } = await loadFeatures()
    expect(isPhoneAuthEnabled()).toBe(true)
  })

  it.each(['false', '1', 'yes', 'on', 'TRUE', 'enabled', ''])(
    'returns false for ambiguous value "%s"',
    async (val) => {
      vi.stubEnv('NEXT_PUBLIC_PHONE_AUTH_ENABLED', val)
      const { isPhoneAuthEnabled } = await loadFeatures()
      expect(isPhoneAuthEnabled()).toBe(false)
    },
  )
})

describe('isTelegramAuthEnabled', () => {
  // Default OFF — the Telegram login button (auth modal), home CTA and the
  // settings "Подключённые сервисы" row must stay hidden unless the flag is
  // exactly "true". Mini App auto-auth is a separate subsystem, unaffected.
  it('returns false by default (no env var)', async () => {
    const { isTelegramAuthEnabled } = await loadFeatures()
    expect(isTelegramAuthEnabled()).toBe(false)
  })

  it('returns true only when NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED is exactly "true"', async () => {
    vi.stubEnv('NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED', 'true')
    const { isTelegramAuthEnabled } = await loadFeatures()
    expect(isTelegramAuthEnabled()).toBe(true)
  })

  it.each(['false', '1', 'yes', 'on', 'TRUE', 'enabled', ''])(
    'returns false for ambiguous value "%s"',
    async (val) => {
      vi.stubEnv('NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED', val)
      const { isTelegramAuthEnabled } = await loadFeatures()
      expect(isTelegramAuthEnabled()).toBe(false)
    },
  )
})

describe('isOAuthIdentityConnectEnabled', () => {
  // Env-driven, default OFF (Google/Apple rows hidden per 2026-05-27 product
  // decision). Was previously hardcoded false — now mirrors the other flags.
  it('returns false by default (no env var)', async () => {
    const { isOAuthIdentityConnectEnabled } = await loadFeatures()
    expect(isOAuthIdentityConnectEnabled()).toBe(false)
  })

  it('returns true only when NEXT_PUBLIC_OAUTH_IDENTITY_CONNECT_ENABLED is exactly "true"', async () => {
    vi.stubEnv('NEXT_PUBLIC_OAUTH_IDENTITY_CONNECT_ENABLED', 'true')
    const { isOAuthIdentityConnectEnabled } = await loadFeatures()
    expect(isOAuthIdentityConnectEnabled()).toBe(true)
  })

  it.each(['false', '1', 'yes', 'on', 'TRUE', 'enabled', ''])(
    'returns false for ambiguous value "%s"',
    async (val) => {
      vi.stubEnv('NEXT_PUBLIC_OAUTH_IDENTITY_CONNECT_ENABLED', val)
      const { isOAuthIdentityConnectEnabled } = await loadFeatures()
      expect(isOAuthIdentityConnectEnabled()).toBe(false)
    },
  )
})

describe('isPairChatEnabled', () => {
  it('returns false by default (no env var)', async () => {
    const { isPairChatEnabled } = await loadFeatures()
    expect(isPairChatEnabled()).toBe(false)
  })

  it('returns true only when NEXT_PUBLIC_PAIR_CHAT_ENABLED is exactly "true"', async () => {
    vi.stubEnv('NEXT_PUBLIC_PAIR_CHAT_ENABLED', 'true')
    const { isPairChatEnabled } = await loadFeatures()
    expect(isPairChatEnabled()).toBe(true)
  })

  it.each(['false', '1', 'yes', 'on', 'TRUE', 'enabled', ''])(
    'returns false for ambiguous value "%s"',
    async (val) => {
      vi.stubEnv('NEXT_PUBLIC_PAIR_CHAT_ENABLED', val)
      const { isPairChatEnabled } = await loadFeatures()
      expect(isPairChatEnabled()).toBe(false)
    },
  )
})

describe('isOffPlatformBookEnabled', () => {
  it('returns false by default (no env var)', async () => {
    const { isOffPlatformBookEnabled } = await loadFeatures()
    expect(isOffPlatformBookEnabled()).toBe(false)
  })

  it('returns true only when NEXT_PUBLIC_OFF_PLATFORM_BOOK_ENABLED is exactly "true"', async () => {
    vi.stubEnv('NEXT_PUBLIC_OFF_PLATFORM_BOOK_ENABLED', 'true')
    const { isOffPlatformBookEnabled } = await loadFeatures()
    expect(isOffPlatformBookEnabled()).toBe(true)
  })

  it.each(['false', '1', 'yes', 'on', 'TRUE', 'enabled', ''])(
    'returns false for ambiguous value "%s"',
    async (val) => {
      vi.stubEnv('NEXT_PUBLIC_OFF_PLATFORM_BOOK_ENABLED', val)
      const { isOffPlatformBookEnabled } = await loadFeatures()
      expect(isOffPlatformBookEnabled()).toBe(false)
    },
  )
})

describe('isStubClaimEnabled', () => {
  it('returns false by default (no env var)', async () => {
    const { isStubClaimEnabled } = await loadFeatures()
    expect(isStubClaimEnabled()).toBe(false)
  })

  it('returns true only when NEXT_PUBLIC_STUB_CLAIM_ENABLED is exactly "true"', async () => {
    vi.stubEnv('NEXT_PUBLIC_STUB_CLAIM_ENABLED', 'true')
    const { isStubClaimEnabled } = await loadFeatures()
    expect(isStubClaimEnabled()).toBe(true)
  })

  it.each(['false', '1', 'yes', 'on', 'TRUE', 'enabled', ''])(
    'returns false for ambiguous value "%s"',
    async (val) => {
      vi.stubEnv('NEXT_PUBLIC_STUB_CLAIM_ENABLED', val)
      const { isStubClaimEnabled } = await loadFeatures()
      expect(isStubClaimEnabled()).toBe(false)
    },
  )
})

describe('isInventoryEnabled', () => {
  it('returns false by default (no env var)', async () => {
    const { isInventoryEnabled } = await loadFeatures()
    expect(isInventoryEnabled()).toBe(false)
  })

  it('returns true only when NEXT_PUBLIC_INVENTORY_ENABLED is exactly "true"', async () => {
    vi.stubEnv('NEXT_PUBLIC_INVENTORY_ENABLED', 'true')
    const { isInventoryEnabled } = await loadFeatures()
    expect(isInventoryEnabled()).toBe(true)
  })

  it.each(['false', '1', 'yes', 'on', 'TRUE', 'enabled', ''])(
    'returns false for ambiguous value "%s"',
    async (val) => {
      vi.stubEnv('NEXT_PUBLIC_INVENTORY_ENABLED', val)
      const { isInventoryEnabled } = await loadFeatures()
      expect(isInventoryEnabled()).toBe(false)
    },
  )
})

describe('isWaitlistEnabled', () => {
  it('returns false by default (no env var)', async () => {
    const { isWaitlistEnabled } = await loadFeatures()
    expect(isWaitlistEnabled()).toBe(false)
  })

  it('returns true only when NEXT_PUBLIC_WAITLIST_ENABLED is exactly "true"', async () => {
    vi.stubEnv('NEXT_PUBLIC_WAITLIST_ENABLED', 'true')
    const { isWaitlistEnabled } = await loadFeatures()
    expect(isWaitlistEnabled()).toBe(true)
  })

  it.each(['false', '1', 'yes', 'on', 'TRUE', 'enabled', ''])(
    'returns false for ambiguous value "%s"',
    async (val) => {
      vi.stubEnv('NEXT_PUBLIC_WAITLIST_ENABLED', val)
      const { isWaitlistEnabled } = await loadFeatures()
      expect(isWaitlistEnabled()).toBe(false)
    },
  )
})

describe('isCalendarSyncEnabled', () => {
  it('returns false by default (no env var)', async () => {
    const { isCalendarSyncEnabled } = await loadFeatures()
    expect(isCalendarSyncEnabled()).toBe(false)
  })

  it('returns true only when NEXT_PUBLIC_CALENDAR_SYNC_ENABLED is exactly "true"', async () => {
    vi.stubEnv('NEXT_PUBLIC_CALENDAR_SYNC_ENABLED', 'true')
    const { isCalendarSyncEnabled } = await loadFeatures()
    expect(isCalendarSyncEnabled()).toBe(true)
  })

  it.each(['false', '1', 'yes', 'on', 'TRUE', 'enabled', ''])(
    'returns false for ambiguous value "%s"',
    async (val) => {
      vi.stubEnv('NEXT_PUBLIC_CALENDAR_SYNC_ENABLED', val)
      const { isCalendarSyncEnabled } = await loadFeatures()
      expect(isCalendarSyncEnabled()).toBe(false)
    },
  )
})

describe('isTaxEnabled', () => {
  it('returns false by default (no env var)', async () => {
    const { isTaxEnabled } = await loadFeatures()
    expect(isTaxEnabled()).toBe(false)
  })

  it('returns true only when NEXT_PUBLIC_TAX_ENABLED is exactly "true"', async () => {
    vi.stubEnv('NEXT_PUBLIC_TAX_ENABLED', 'true')
    const { isTaxEnabled } = await loadFeatures()
    expect(isTaxEnabled()).toBe(true)
  })

  it.each(['false', '1', 'yes', 'on', 'TRUE', 'enabled', ''])(
    'returns false for ambiguous value "%s"',
    async (val) => {
      vi.stubEnv('NEXT_PUBLIC_TAX_ENABLED', val)
      const { isTaxEnabled } = await loadFeatures()
      expect(isTaxEnabled()).toBe(false)
    },
  )
})

describe('isContentEnabled', () => {
  it('returns false by default (no env var)', async () => {
    const { isContentEnabled } = await loadFeatures()
    expect(isContentEnabled()).toBe(false)
  })

  it('returns true only when NEXT_PUBLIC_CONTENT_ENABLED is exactly "true"', async () => {
    vi.stubEnv('NEXT_PUBLIC_CONTENT_ENABLED', 'true')
    const { isContentEnabled } = await loadFeatures()
    expect(isContentEnabled()).toBe(true)
  })

  it.each(['false', '1', 'yes', 'on', 'TRUE', 'enabled', ''])(
    'returns false for ambiguous value "%s"',
    async (val) => {
      vi.stubEnv('NEXT_PUBLIC_CONTENT_ENABLED', val)
      const { isContentEnabled } = await loadFeatures()
      expect(isContentEnabled()).toBe(false)
    },
  )
})

describe('isPackageIssueEnabled', () => {
  it('returns false by default (no env var)', async () => {
    const { isPackageIssueEnabled } = await loadFeatures()
    expect(isPackageIssueEnabled()).toBe(false)
  })

  it('returns true only when NEXT_PUBLIC_PACKAGE_ISSUE_ENABLED is exactly "true"', async () => {
    vi.stubEnv('NEXT_PUBLIC_PACKAGE_ISSUE_ENABLED', 'true')
    const { isPackageIssueEnabled } = await loadFeatures()
    expect(isPackageIssueEnabled()).toBe(true)
  })

  it.each(['false', '1', 'yes', 'on', 'TRUE', 'enabled', ''])(
    'returns false for ambiguous value "%s"',
    async (val) => {
      vi.stubEnv('NEXT_PUBLIC_PACKAGE_ISSUE_ENABLED', val)
      const { isPackageIssueEnabled } = await loadFeatures()
      expect(isPackageIssueEnabled()).toBe(false)
    },
  )
})

describe('isDemandEnabled', () => {
  it('returns false by default (no env var)', async () => {
    const { isDemandEnabled } = await loadFeatures()
    expect(isDemandEnabled()).toBe(false)
  })

  it('returns true only when NEXT_PUBLIC_DEMAND_ENABLED is exactly "true"', async () => {
    vi.stubEnv('NEXT_PUBLIC_DEMAND_ENABLED', 'true')
    const { isDemandEnabled } = await loadFeatures()
    expect(isDemandEnabled()).toBe(true)
  })

  it.each(['false', '1', 'yes', 'on', 'TRUE', 'enabled', ''])(
    'returns false for ambiguous value "%s"',
    async (val) => {
      vi.stubEnv('NEXT_PUBLIC_DEMAND_ENABLED', val)
      const { isDemandEnabled } = await loadFeatures()
      expect(isDemandEnabled()).toBe(false)
    },
  )
})
