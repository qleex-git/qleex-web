import { describe, it, expect } from 'vitest'
import { computeArrivalReadiness } from '../arrival-readiness'

const NOW = new Date('2026-04-18T10:00:00Z')

describe('computeArrivalReadiness', () => {
  it('returns READY for exact + entrance + high confidence + fresh', () => {
    expect(
      computeArrivalReadiness({
        precisionLevel: 'EXACT',
        accessNotes: { entrance: '3' },
        confidence: 0.95,
        geoUpdatedAt: NOW.toISOString(),
        viewerIsOwnerOrStaff: true,
        now: NOW,
      }),
    ).toBe('READY')
  })

  it('returns PRIVACY_HIDDEN when GENERALIZED and viewer not owner', () => {
    expect(
      computeArrivalReadiness({
        precisionLevel: 'GENERALIZED',
        accessNotes: { entrance: '3' },
        confidence: 0.95,
        viewerIsOwnerOrStaff: false,
        now: NOW,
      }),
    ).toBe('PRIVACY_HIDDEN')
  })

  it('owner of GENERALIZED is not hidden', () => {
    expect(
      computeArrivalReadiness({
        precisionLevel: 'GENERALIZED',
        accessNotes: { entrance: '3' },
        confidence: 0.95,
        viewerIsOwnerOrStaff: true,
        now: NOW,
      }),
    ).toBe('NEEDS_DETAILS') // precision not EXACT → falls out of READY branch
  })

  it('low confidence trumps READY', () => {
    expect(
      computeArrivalReadiness({
        precisionLevel: 'EXACT',
        accessNotes: { entrance: '3' },
        confidence: 0.5,
        viewerIsOwnerOrStaff: true,
        now: NOW,
      }),
    ).toBe('LOW_CONFIDENCE')
  })

  it('stale when geoUpdatedAt > 180 days', () => {
    expect(
      computeArrivalReadiness({
        precisionLevel: 'EXACT',
        accessNotes: { entrance: '3' },
        confidence: 0.95,
        geoUpdatedAt: new Date('2025-08-01T00:00:00Z').toISOString(),
        viewerIsOwnerOrStaff: true,
        now: NOW,
      }),
    ).toBe('STALE')
  })

  it('NEEDS_DETAILS when entrance missing', () => {
    expect(
      computeArrivalReadiness({
        precisionLevel: 'EXACT',
        accessNotes: { comment: 'вход со двора' },
        confidence: 0.95,
        viewerIsOwnerOrStaff: true,
        now: NOW,
      }),
    ).toBe('NEEDS_DETAILS')
  })

  it('null confidence does not mark LOW_CONFIDENCE', () => {
    expect(
      computeArrivalReadiness({
        precisionLevel: 'EXACT',
        accessNotes: { entrance: '3' },
        confidence: null,
        viewerIsOwnerOrStaff: true,
        now: NOW,
      }),
    ).toBe('READY')
  })

  it('privacy wins over low confidence', () => {
    expect(
      computeArrivalReadiness({
        precisionLevel: 'GENERALIZED',
        confidence: 0.3,
        viewerIsOwnerOrStaff: false,
        now: NOW,
      }),
    ).toBe('PRIVACY_HIDDEN')
  })
})
