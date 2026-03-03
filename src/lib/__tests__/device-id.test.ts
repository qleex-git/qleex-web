import { describe, it, expect, beforeEach } from 'vitest'
import { getDeviceId } from '../device-id'

beforeEach(() => localStorage.clear())

describe('getDeviceId', () => {
  it('generates a UUID on first call and stores it', () => {
    const id = getDeviceId()
    expect(id).toBeDefined()
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
    expect(localStorage.getItem('qleex-device-id')).toBe(id)
  })

  it('returns the same id on subsequent calls', () => {
    const first = getDeviceId()
    const second = getDeviceId()
    expect(first).toBe(second)
  })

  it('returns existing id from localStorage', () => {
    localStorage.setItem('qleex-device-id', 'existing-device-id')
    expect(getDeviceId()).toBe('existing-device-id')
  })
})
