import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../route'

/**
 * The runtime-config probe reports the build-time NEXT_PUBLIC_* flag values
 * baked into the deployed frontend, so ops can verify the live build without
 * shelling into the host. The feature-flag helpers read process.env at call
 * time, so stubbing env before GET() exercises the real wiring.
 */
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('GET /api/runtime-config', () => {
  it('exposes the identity flags, both false by default (no env vars)', async () => {
    const res = await GET()
    const body = await res.json()
    // Keys must be present so ops can probe them; both default OFF.
    expect(body).toHaveProperty('telegramAuthEnabled', false)
    expect(body).toHaveProperty('oauthIdentityConnectEnabled', false)
    // The pre-existing probe fields stay present too.
    expect(body).toHaveProperty('phoneAuthEnabled')
    expect(body).toHaveProperty('paymentsEnabled')
    expect(body).toHaveProperty('fullCardEnabled')
  })

  it('reflects NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED / OAUTH_IDENTITY_CONNECT_ENABLED', async () => {
    vi.stubEnv('NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED', 'true')
    vi.stubEnv('NEXT_PUBLIC_OAUTH_IDENTITY_CONNECT_ENABLED', 'true')
    const res = await GET()
    const body = await res.json()
    expect(body.telegramAuthEnabled).toBe(true)
    expect(body.oauthIdentityConnectEnabled).toBe(true)
  })

  it('only "true" enables the Telegram flag (defends against ambiguous values)', async () => {
    vi.stubEnv('NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED', '1')
    const res = await GET()
    const body = await res.json()
    expect(body.telegramAuthEnabled).toBe(false)
  })

  it('exposes clientImportEnabled (T1.2): present, default false, true only for exactly "true"', async () => {
    expect(await (await GET()).json()).toHaveProperty('clientImportEnabled', false)

    vi.stubEnv('NEXT_PUBLIC_CLIENT_IMPORT_ENABLED', 'true')
    expect((await (await GET()).json()).clientImportEnabled).toBe(true)

    vi.stubEnv('NEXT_PUBLIC_CLIENT_IMPORT_ENABLED', '1')
    expect((await (await GET()).json()).clientImportEnabled).toBe(false)
  })

  it.each([
    ['taxEnabled', 'NEXT_PUBLIC_TAX_ENABLED'],
    ['contentEnabled', 'NEXT_PUBLIC_CONTENT_ENABLED'],
    ['demandEnabled', 'NEXT_PUBLIC_DEMAND_ENABLED'],
    ['packageIssueEnabled', 'NEXT_PUBLIC_PACKAGE_ISSUE_ENABLED'],
  ])('exposes Tier 2 flag %s: present, default false, true only for exactly "true"', async (key, env) => {
    expect(await (await GET()).json()).toHaveProperty(key, false)

    vi.stubEnv(env, 'true')
    expect((await (await GET()).json())[key]).toBe(true)

    vi.stubEnv(env, '1')
    expect((await (await GET()).json())[key]).toBe(false)
  })

  it('never lands in a shared CDN cache (private Cache-Control)', async () => {
    const res = await GET()
    expect(res.headers.get('Cache-Control')).toContain('private')
  })
})
