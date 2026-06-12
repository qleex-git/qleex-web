import { describe, it, expect } from 'vitest'
import { buildProfileSchema } from '../schema'

describe('buildProfileSchema displayName', () => {
  const base = { city: 'Москва', address: 'ул. Тверская, 1' }

  it('accepts any displayName (no containment rule — single source of truth)', () => {
    const schema = buildProfileSchema()
    expect(schema.safeParse({ ...base, displayName: 'Салон Красоты' }).success).toBe(true)
    expect(schema.safeParse({ ...base, displayName: 'Любое Имя' }).success).toBe(true)
  })

  it('still requires a non-empty displayName', () => {
    const schema = buildProfileSchema()
    const r = schema.safeParse({ ...base, displayName: '' })
    expect(r.success).toBe(false)
  })

  it('treats a cleared cancellationWindowHours (NaN) as undefined, not an error', () => {
    const schema = buildProfileSchema()
    const r = schema.safeParse({ ...base, displayName: 'X', cancellationWindowHours: Number.NaN })
    expect(r.success).toBe(true)
    if (r.success) expect(r.data.cancellationWindowHours).toBeUndefined()
  })
})
