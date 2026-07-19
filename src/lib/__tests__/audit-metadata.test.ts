import { describe, it, expect } from 'vitest'
import { formatMetaValue, parseMetadataObject, changePairs } from '@/lib/audit-metadata'

describe('formatMetaValue', () => {
  it('localises ISO datetimes to Moscow time', () => {
    // 09:30 UTC -> 12:30 Moscow (UTC+3)
    const out = formatMetaValue('2026-07-20T09:30:00Z')
    expect(out).toContain('12:30 МСК')
    expect(out).toContain('2026')
    expect(out).not.toContain('09:30')
  })

  it('passes through non-datetime strings and numbers unchanged', () => {
    expect(formatMetaValue('PENDING')).toBe('PENDING')
    expect(formatMetaValue('2026-07-20')).toBe('2026-07-20') // date-only, no time component
    expect(formatMetaValue(42)).toBe('42')
    expect(formatMetaValue(true)).toBe('true')
  })
})

describe('parseMetadataObject', () => {
  it('parses a JSON object', () => {
    expect(parseMetadataObject('{"a":1,"b":"x"}')).toEqual({ a: 1, b: 'x' })
  })
  it('returns {} for null, arrays, and invalid JSON', () => {
    expect(parseMetadataObject(null)).toEqual({})
    expect(parseMetadataObject(undefined)).toEqual({})
    expect(parseMetadataObject('[1,2,3]')).toEqual({})
    expect(parseMetadataObject('not json')).toEqual({})
  })
})

describe('changePairs', () => {
  it('pairs old<Suffix> with new<Suffix> and labels known suffixes', () => {
    const pairs = changePairs({ oldStatus: 'PENDING', newStatus: 'CONFIRMED', reason: 'x' })
    expect(pairs).toEqual([{ key: 'oldStatus', label: 'Статус', before: 'PENDING', after: 'CONFIRMED' }])
  })

  it('formats ISO datetime changes to Moscow time', () => {
    const pairs = changePairs({ oldStartsAt: '2026-07-20T09:30:00Z', newStartsAt: '2026-07-21T12:00:00Z' })
    expect(pairs).toHaveLength(1)
    expect(pairs[0]!.label).toBe('Начало')
    expect(pairs[0]!.before).toContain('12:30 МСК')
    expect(pairs[0]!.after).toContain('15:00 МСК')
  })

  it('recognises oldValue/newValue and from/to pairs', () => {
    expect(changePairs({ oldValue: 'CLIENT', newValue: 'MASTER' })[0]).toMatchObject({ label: 'Значение', before: 'CLIENT', after: 'MASTER' })
    expect(changePairs({ from: 'DRAFT', to: 'SCHEDULED' })[0]).toMatchObject({ label: 'Значение', before: 'DRAFT', after: 'SCHEDULED' })
  })

  it('ignores an unpaired old key and empty metadata', () => {
    expect(changePairs({ oldStatus: 'PENDING' })).toEqual([])
    expect(changePairs({})).toEqual([])
  })
})

describe('audit-metadata — review edge cases', () => {
  it('formatMetaValue renders null/undefined as a dash and objects/arrays as JSON', () => {
    expect(formatMetaValue(null)).toBe('—')
    expect(formatMetaValue(undefined)).toBe('—')
    expect(formatMetaValue({ city: 'Moscow' })).toBe('{"city":"Moscow"}')
    expect(formatMetaValue([1, 2, 3])).toBe('[1,2,3]')
  })

  it('formatMetaValue returns the raw string for an ISO-shaped but calendar-invalid datetime', () => {
    expect(formatMetaValue('2026-13-45T99:99:00Z')).toBe('2026-13-45T99:99:00Z')
  })

  it('parseMetadataObject returns {} for bare JSON scalars', () => {
    for (const s of ['42', '"str"', 'true', 'null']) expect(parseMetadataObject(s)).toEqual({})
  })

  it('changePairs renders object-valued changes as JSON, not [object Object]', () => {
    const pairs = changePairs({ oldValue: { a: 1 }, newValue: { a: 2 } })
    expect(pairs[0]!.before).toBe('{"a":1}')
    expect(pairs[0]!.after).toBe('{"a":2}')
  })

  it('changePairs does not duplicate a change conveyed by both from/to and old*/new*', () => {
    const pairs = changePairs({ oldStatus: 'PENDING', newStatus: 'CONFIRMED', from: 'PENDING', to: 'CONFIRMED' })
    expect(pairs).toHaveLength(1)
    expect(pairs[0]!.label).toBe('Статус')
  })

  it('changePairs keeps a from/to pair distinct from an unrelated old*/new* change', () => {
    expect(changePairs({ oldStatus: 'A', newStatus: 'B', from: 'X', to: 'Y' })).toHaveLength(2)
  })

  it('changePairs ignores oldest/newest and a bare old/new (no PascalCase boundary)', () => {
    expect(changePairs({ oldest: 3, newest: 7 })).toEqual([])
    expect(changePairs({ old: 'x', new: 'y' })).toEqual([])
  })

  it('changePairs labels known suffixes and falls back to the raw suffix for unknown', () => {
    expect(changePairs({ oldCategory: 'A', newCategory: 'B' })[0]!.label).toBe('Категория')
    expect(changePairs({ oldEndsAt: '2026-07-20T09:00:00Z', newEndsAt: '2026-07-20T10:00:00Z' })[0]!.label).toBe('Конец')
    expect(changePairs({ oldRole: 'CLIENT', newRole: 'MASTER' })[0]!.label).toBe('Роль')
    expect(changePairs({ oldWidget: '1', newWidget: '2' })[0]!.label).toBe('Widget')
  })
})
