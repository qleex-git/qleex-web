import { describe, it, expect } from 'vitest'
import {
  snapToGrid,
  describePrecision,
  explainPrecision,
  coordsRespectPrecision,
  PRECISION_DECIMALS,
} from '../precision'

describe('snapToGrid', () => {
  const point = { lat: 55.75318, lng: 37.61743 }

  it('leaves EXACT unchanged', () => {
    expect(snapToGrid(point, 'EXACT')).toEqual(point)
  })

  it('snaps GENERALIZED to ~300m grid', () => {
    const snapped = snapToGrid(point, 'GENERALIZED')
    expect(snapped.lat).toBeCloseTo(55.752, 3)
    expect(snapped.lng).toBeCloseTo(37.617, 3)
  })

  it('snaps AREA to ~3km grid', () => {
    const snapped = snapToGrid(point, 'AREA')
    expect(snapped.lat).toBeCloseTo(55.74, 2)
    expect(snapped.lng).toBeCloseTo(37.62, 2)
  })

  it('passes through NONE', () => {
    expect(snapToGrid(point, 'NONE')).toEqual(point)
  })
})

describe('describePrecision / explainPrecision', () => {
  it('gives short chip copy per level', () => {
    expect(describePrecision('EXACT')).toContain('Точный')
    expect(describePrecision('GENERALIZED')).toContain('район')
    expect(describePrecision('AREA')).toContain('метро')
    expect(describePrecision('NONE')).toContain('не')
  })

  it('provides longer tooltip copy', () => {
    expect(explainPrecision('GENERALIZED')).toContain('после подтверждения')
    expect(explainPrecision('EXACT')).toContain('маршрут')
  })
})

describe('coordsRespectPrecision', () => {
  it('accepts 6-decimal EXACT coordinates', () => {
    expect(coordsRespectPrecision({ lat: 55.753184, lng: 37.617432 }, 'EXACT')).toBe(true)
  })

  it('rejects >3-decimal for GENERALIZED (privacy tripwire)', () => {
    expect(coordsRespectPrecision({ lat: 55.7531, lng: 37.6174 }, 'GENERALIZED')).toBe(false)
  })

  it('accepts 3-decimal GENERALIZED', () => {
    expect(coordsRespectPrecision({ lat: 55.753, lng: 37.617 }, 'GENERALIZED')).toBe(true)
  })

  it('always accepts NONE (no coords requirement)', () => {
    expect(coordsRespectPrecision({ lat: 55.7531, lng: 37.6174 }, 'NONE')).toBe(true)
  })

  it('PRECISION_DECIMALS exports match public contract', () => {
    expect(PRECISION_DECIMALS.EXACT).toBe(6)
    expect(PRECISION_DECIMALS.GENERALIZED).toBe(3)
    expect(PRECISION_DECIMALS.AREA).toBe(2)
  })
})
