import { describe, it, expect } from 'vitest'
import { getModerationActions, type ModerationSubject } from '../moderationActions'

// ADMIN has both MODERATE_MASTERS and CHANGE_USER_STATUS; CLIENT has neither.
const ADMIN = 'ADMIN'

function subject(overrides: Partial<ModerationSubject>): ModerationSubject {
  return {
    role: 'MASTER',
    accountStatus: 'ACTIVE',
    moderationStatus: null,
    isSelf: false,
    perms: ADMIN,
    ...overrides,
  }
}

const ids = (s: ModerationSubject) => getModerationActions(s).map((a) => a.id)

describe('getModerationActions', () => {
  it('PENDING master → approve + reject (+ block) + account suspend/ban', () => {
    const out = ids(subject({ moderationStatus: 'PENDING' }))
    expect(out).toEqual(expect.arrayContaining(['approve', 'reject', 'block', 'suspend', 'ban']))
    expect(out).not.toContain('pause')
    expect(out).not.toContain('unblock')
  })

  it('APPROVED master → pause + block, not approve/reject', () => {
    const out = ids(subject({ moderationStatus: 'APPROVED' }))
    expect(out).toEqual(expect.arrayContaining(['pause', 'block']))
    expect(out).not.toContain('approve')
    expect(out).not.toContain('reject')
    expect(out).not.toContain('unpause')
  })

  it('PAUSED master → unpause + block', () => {
    const out = ids(subject({ moderationStatus: 'PAUSED' }))
    expect(out).toEqual(expect.arrayContaining(['unpause', 'block']))
    expect(out).not.toContain('pause')
  })

  it('BLOCKED master → unblock only (no pause/block)', () => {
    const out = ids(subject({ moderationStatus: 'BLOCKED' }))
    expect(out).toContain('unblock')
    expect(out).not.toContain('block')
    expect(out).not.toContain('pause')
  })

  it('SUSPENDED account → reactivate + ban (no suspend)', () => {
    const out = ids(subject({ role: 'CLIENT', moderationStatus: null, accountStatus: 'SUSPENDED' }))
    expect(out).toEqual(expect.arrayContaining(['reactivate', 'ban']))
    expect(out).not.toContain('suspend')
  })

  it('BANNED account → reactivate only', () => {
    const out = ids(subject({ role: 'CLIENT', accountStatus: 'BANNED' }))
    expect(out).toEqual(['reactivate'])
  })

  it('isSelf blocks account danger actions (no self-ban/suspend)', () => {
    const out = ids(subject({ role: 'ADMIN', accountStatus: 'ACTIVE', isSelf: true }))
    expect(out).not.toContain('suspend')
    expect(out).not.toContain('ban')
  })

  it('CLIENT never gets moderation-group actions', () => {
    const out = getModerationActions(subject({ role: 'CLIENT', moderationStatus: 'PENDING', accountStatus: 'ACTIVE' }))
    expect(out.every((a) => a.group === 'account')).toBe(true)
  })

  it('no moderation perm → moderation actions dropped', () => {
    const out = ids(subject({ moderationStatus: 'PENDING', perms: 'CLIENT' }))
    expect(out).toHaveLength(0)
  })

  it('orders positive → warning → danger', () => {
    const rank = { positive: 0, neutral: 1, warning: 2, danger: 3 } as const
    const sevs = getModerationActions(subject({ moderationStatus: 'PENDING' })).map((a) => rank[a.severity])
    expect(sevs).toEqual([...sevs].sort((a, b) => a - b))
  })

  it('reject/pause/block carry a category taxonomy; suspend/ban do not', () => {
    const actions = getModerationActions(subject({ moderationStatus: 'PENDING' }))
    expect(actions.find((a) => a.id === 'reject')?.categories?.length).toBeGreaterThan(0)
    expect(actions.find((a) => a.id === 'block')?.categories?.length).toBeGreaterThan(0)
    expect(actions.find((a) => a.id === 'suspend')?.categories).toBeUndefined()
  })

  it('every action carries booking-impact copy', () => {
    for (const status of ['PENDING', 'APPROVED', 'PAUSED', 'BLOCKED'] as const) {
      for (const a of getModerationActions(subject({ moderationStatus: status }))) {
        expect(a.bookingImpact.length).toBeGreaterThan(0)
      }
    }
  })
})
