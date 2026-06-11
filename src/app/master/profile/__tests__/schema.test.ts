import { describe, it, expect } from 'vitest'
import { buildProfileSchema, displayNameContainsRegistrationName } from '../schema'

describe('displayNameContainsRegistrationName', () => {
  it('passes when displayName contains the registration name', () => {
    expect(displayNameContainsRegistrationName('Студия Анны Ивановой', 'Анна')).toBe(false)
    expect(displayNameContainsRegistrationName('Мастер Анна Иванова', 'Анна')).toBe(true)
  })

  it('is case-insensitive', () => {
    expect(displayNameContainsRegistrationName('СТУДИЯ анна', 'Анна')).toBe(true)
  })

  it('normalises whitespace on both sides', () => {
    expect(displayNameContainsRegistrationName('Мастер Анна Иванова', '  Анна   Иванова ')).toBe(true)
  })

  it('skips the rule (returns true) when registration name is empty/null', () => {
    expect(displayNameContainsRegistrationName('что угодно', null)).toBe(true)
    expect(displayNameContainsRegistrationName('что угодно', '')).toBe(true)
    expect(displayNameContainsRegistrationName('что угодно', '   ')).toBe(true)
  })

  it('fails when the name is absent', () => {
    expect(displayNameContainsRegistrationName('Салон Красоты', 'Анна')).toBe(false)
  })
})

describe('buildProfileSchema displayName', () => {
  const base = { city: 'Москва', address: 'ул. Тверская, 1' }

  it('rejects a displayName missing the registration name', () => {
    const schema = buildProfileSchema('Анна')
    const r = schema.safeParse({ ...base, displayName: 'Салон Красоты' })
    expect(r.success).toBe(false)
    if (!r.success) {
      const issue = r.error.issues.find((i) => i.path[0] === 'displayName')
      expect(issue?.message).toContain('Анна')
    }
  })

  it('accepts a displayName containing the registration name', () => {
    const schema = buildProfileSchema('Анна')
    const r = schema.safeParse({ ...base, displayName: 'Студия Анна' })
    expect(r.success).toBe(true)
  })

  it('accepts any displayName when there is no registration name', () => {
    const schema = buildProfileSchema(null)
    const r = schema.safeParse({ ...base, displayName: 'Любое Имя' })
    expect(r.success).toBe(true)
  })

  it('still requires a non-empty displayName', () => {
    const schema = buildProfileSchema('Анна')
    const r = schema.safeParse({ ...base, displayName: '' })
    expect(r.success).toBe(false)
  })

  it('treats a cleared cancellationWindowHours (NaN) as undefined, not an error', () => {
    const schema = buildProfileSchema(null)
    const r = schema.safeParse({ ...base, displayName: 'X', cancellationWindowHours: Number.NaN })
    expect(r.success).toBe(true)
    if (r.success) expect(r.data.cancellationWindowHours).toBeUndefined()
  })
})
