import { describe, it, expect } from 'vitest'
import { getUserStatusMeta } from '../userStatusMeta'

describe('getUserStatusMeta', () => {
  it('returns meta for known statuses', () => {
    expect(getUserStatusMeta('ACTIVE').label).toBe('Активен')
    expect(getUserStatusMeta('SUSPENDED').badgeVariant).toBe('destructive')
    // BANNED is terminal → the error state token. SUSPENDED is recoverable and
    // deliberately stays on `warning`, so assert they are NOT the same colour.
    expect(getUserStatusMeta('BANNED').colorClass).toContain('state-error')
    expect(getUserStatusMeta('SUSPENDED').colorClass).toContain('state-warning')
  })

  it('returns fallback with raw label for unknown status', () => {
    const meta = getUserStatusMeta('NEW_STATUS')
    expect(meta.label).toBe('NEW_STATUS')
    expect(meta.badgeVariant).toBe('outline')
    expect(meta.colorClass).toContain('bg-muted text-foreground/60')
  })
})
