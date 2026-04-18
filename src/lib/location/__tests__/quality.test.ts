import { describe, it, expect } from 'vitest'
import { computeLocationQualityScore } from '../quality'

const NOW = new Date('2026-04-18T10:00:00Z')

describe('computeLocationQualityScore', () => {
  it('scores a pristine location at 100', () => {
    const result = computeLocationQualityScore({
      precisionLevel: 'EXACT',
      geoSource: 'DADATA',
      geoUpdatedAt: NOW.toISOString(),
      accessNotes: {
        entrance: '3',
        apartment: '45',
        floor: '5',
        intercom: '4521',
        parkingHint: 'во дворе',
        comment: 'вход со двора',
      },
      landmark: 'Рядом с м. Тверская',
      confidence: 1.0,
      now: NOW,
    })
    expect(result.score).toBe(100)
    expect(result.arrivalReadiness).toBe('READY')
  })

  it('listingConsistency is null for optimistic client view', () => {
    const result = computeLocationQualityScore({
      precisionLevel: 'EXACT',
      geoSource: 'DADATA',
      now: NOW,
    })
    expect(result.listingConsistency).toBeNull()
  })

  it('NONE precision scores zero', () => {
    const result = computeLocationQualityScore({
      precisionLevel: 'NONE',
      now: NOW,
    })
    expect(result.breakdown.precision).toBe(0)
  })

  it('GENERALIZED drops score relative to EXACT', () => {
    const exact = computeLocationQualityScore({
      precisionLevel: 'EXACT',
      geoSource: 'DADATA',
      now: NOW,
    })
    const generalized = computeLocationQualityScore({
      precisionLevel: 'GENERALIZED',
      geoSource: 'DADATA',
      now: NOW,
    })
    expect(generalized.score).toBeLessThan(exact.score)
  })

  it('MANUAL source worth less than DADATA', () => {
    const manual = computeLocationQualityScore({
      precisionLevel: 'EXACT',
      geoSource: 'MANUAL',
      now: NOW,
    }).breakdown.source
    const dadata = computeLocationQualityScore({
      precisionLevel: 'EXACT',
      geoSource: 'DADATA',
      now: NOW,
    }).breakdown.source
    expect(manual).toBeLessThan(dadata)
  })

  it('accessNotes cap at 20', () => {
    // entrance 8 + apartment 4 + floor 3 + intercom 3 + parkingHint 1 + comment 1 = 20
    const result = computeLocationQualityScore({
      precisionLevel: 'EXACT',
      accessNotes: {
        entrance: '3',
        apartment: '45',
        floor: '5',
        intercom: '4521',
        parkingHint: 'во дворе',
        comment: 'text',
      },
      now: NOW,
    })
    expect(result.breakdown.accessNotes).toBe(20)
  })

  it('entrance-only scores 8 of 20', () => {
    const result = computeLocationQualityScore({
      precisionLevel: 'EXACT',
      accessNotes: { entrance: '3' },
      now: NOW,
    })
    expect(result.breakdown.accessNotes).toBe(8)
  })

  it('stale geo scores 0 recency', () => {
    const result = computeLocationQualityScore({
      precisionLevel: 'EXACT',
      geoUpdatedAt: '2024-12-01T00:00:00Z',
      now: NOW,
    })
    expect(result.breakdown.recency).toBe(0)
  })

  it('no landmark triggers ADD_LANDMARK suggestion', () => {
    const result = computeLocationQualityScore({
      precisionLevel: 'EXACT',
      geoSource: 'DADATA',
      now: NOW,
    })
    expect(result.suggestions.some((s) => s.code === 'ADD_LANDMARK')).toBe(true)
  })

  it('no entrance triggers ADD_ENTRANCE suggestion', () => {
    const result = computeLocationQualityScore({
      precisionLevel: 'EXACT',
      landmark: 'X',
      now: NOW,
    })
    expect(result.suggestions.some((s) => s.code === 'ADD_ENTRANCE')).toBe(true)
  })

  it('low confidence triggers VERIFY_COORDS suggestion', () => {
    const result = computeLocationQualityScore({
      precisionLevel: 'EXACT',
      confidence: 0.4,
      now: NOW,
    })
    expect(result.suggestions.some((s) => s.code === 'VERIFY_COORDS')).toBe(true)
  })

  it('MANUAL source triggers NORMALIZE_DADATA suggestion', () => {
    const result = computeLocationQualityScore({
      precisionLevel: 'EXACT',
      geoSource: 'MANUAL',
      now: NOW,
    })
    expect(result.suggestions.some((s) => s.code === 'NORMALIZE_DADATA')).toBe(true)
  })
})
