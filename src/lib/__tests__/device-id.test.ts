import { describe, it, expect, beforeEach } from 'vitest'
import { getDeviceId } from '../device-id'

function clearCookies() {
  for (const part of document.cookie.split('; ')) {
    const name = part.split('=')[0]
    if (name) document.cookie = `${name}=; Path=/; Max-Age=0`
  }
}

beforeEach(() => {
  localStorage.clear()
  clearCookies()
})

describe('getDeviceId', () => {
  it('generates a UUID on first call and stores it in BOTH localStorage and the cookie', () => {
    const id = getDeviceId()
    expect(id).toBeDefined()
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
    expect(localStorage.getItem('qleex-device-id')).toBe(id)
    expect(document.cookie).toContain(`qleex_did=${id}`)
  })

  it('returns the same id on subsequent calls', () => {
    expect(getDeviceId()).toBe(getDeviceId())
  })

  it('cookie wins over a differing localStorage value (the shared cross-subdomain id)', () => {
    document.cookie = 'qleex_did=cookie-id; Path=/'
    localStorage.setItem('qleex-device-id', 'stale-local-id')
    expect(getDeviceId()).toBe('cookie-id')
    // localStorage is re-mirrored to the authoritative cookie value.
    expect(localStorage.getItem('qleex-device-id')).toBe('cookie-id')
  })

  it('seeds the cookie from an existing localStorage id (migration → no forced logout)', () => {
    // Pre-cookie sessions have an RT bound to this localStorage id; promoting it
    // to the cookie keeps the current subdomain's session valid.
    localStorage.setItem('qleex-device-id', 'existing-device-id')
    expect(getDeviceId()).toBe('existing-device-id')
    expect(document.cookie).toContain('qleex_did=existing-device-id')
  })
})
