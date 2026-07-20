import { describe, it, expect } from 'vitest'
import { getRoleMeta, KNOWN_ROLES } from '../userRoleMeta'

describe('getRoleMeta', () => {
  it('returns meta for known roles', () => {
    expect(getRoleMeta('CLIENT').label).toBe('Клиент')
    expect(getRoleMeta('MASTER').badgeVariant).toBe('secondary')
    expect(getRoleMeta('ADMIN').colorClass).toContain('bg-red')
  })

  it('returns fallback with raw label for unknown role', () => {
    const meta = getRoleMeta('UNKNOWN_ROLE')
    expect(meta.label).toBe('UNKNOWN_ROLE')
    expect(meta.badgeVariant).toBe('outline')
    expect(meta.colorClass).toContain('bg-muted text-foreground/70')
  })

  it('KNOWN_ROLES includes all expected roles', () => {
    expect(KNOWN_ROLES).toContain('CLIENT')
    expect(KNOWN_ROLES).toContain('MASTER')
    expect(KNOWN_ROLES).toContain('ADMIN')
    expect(KNOWN_ROLES).toContain('SUPPORT')
    expect(KNOWN_ROLES).toContain('FINANCE')
    expect(KNOWN_ROLES).toContain('SUPER_ADMIN')
  })
})
