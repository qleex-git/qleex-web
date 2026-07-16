import { describe, it, expect } from 'vitest'
import { getUserStatusMeta } from '../userStatusMeta'

describe('getUserStatusMeta', () => {
  it('returns meta for known statuses', () => {
    expect(getUserStatusMeta('ACTIVE').label).toBe('Активен')
    expect(getUserStatusMeta('SUSPENDED').badgeVariant).toBe('destructive')
    expect(getUserStatusMeta('BANNED').colorClass).toContain('bg-red')
  })

  it('returns fallback with raw label for unknown status', () => {
    const meta = getUserStatusMeta('NEW_STATUS')
    expect(meta.label).toBe('NEW_STATUS')
    expect(meta.badgeVariant).toBe('outline')
    expect(meta.colorClass).toContain('bg-gray-100 text-gray-700')
  })
})
