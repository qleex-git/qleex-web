import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock the shared axios wrapper so we assert on URLs + bodies without a network.
const { get, post, put, del } = vi.hoisted(() => ({
  get: vi.fn(() => Promise.resolve({ data: { data: {} } })),
  post: vi.fn(() => Promise.resolve({ data: { data: {} } })),
  put: vi.fn(() => Promise.resolve({ data: { data: {} } })),
  del: vi.fn(() => Promise.resolve({ data: { data: null } })),
}))

vi.mock('@/lib/api/helpers', () => ({
  api: { get, post, put, delete: del },
  cleanParams: (x: unknown) => x,
}))

import { mastersApi } from '@/lib/api/masters'

describe('mastersApi.updateScheduleConfig — «тип графика» (Feature 4)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('WEEKLY → PUT /app/masters/me/schedule-config with just the type (clears rotation)', () => {
    mastersApi.updateScheduleConfig({ scheduleType: 'WEEKLY' })
    expect(put).toHaveBeenCalledWith('/app/masters/me/schedule-config', { scheduleType: 'WEEKLY' })
  })

  it('CYCLIC → PUT with the full rotation body verbatim', () => {
    const body = {
      scheduleType: 'CYCLIC' as const,
      cycleWorkDays: 2,
      cycleOffDays: 2,
      cycleAnchorDate: '2026-08-01',
      cycleStartTime: '09:00',
      cycleEndTime: '18:00',
      scheduleEffectiveFrom: null,
      scheduleEffectiveTo: null,
    }
    mastersApi.updateScheduleConfig(body)
    expect(put).toHaveBeenCalledWith('/app/masters/me/schedule-config', body)
  })

  it('does not touch the FULL-REPLACE profile PUT (/app/masters/me)', () => {
    mastersApi.updateScheduleConfig({ scheduleType: 'WEEKLY' })
    expect(put).toHaveBeenCalledTimes(1)
    expect(put).not.toHaveBeenCalledWith('/app/masters/me', expect.anything())
  })
})
