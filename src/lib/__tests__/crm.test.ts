import { describe, it, expect } from 'vitest'
import { SEGMENT_META, RISK_META, SORT_OPTIONS, formatRubles } from '@/lib/crm'

describe('SEGMENT_META', () => {
  it('has all segments', () => {
    expect(Object.keys(SEGMENT_META)).toEqual(['NEW', 'RETURNING', 'LOYAL', 'LAPSED'])
  })

  it('each segment has label and className', () => {
    for (const meta of Object.values(SEGMENT_META)) {
      expect(meta.label).toBeTruthy()
      expect(meta.className).toBeTruthy()
    }
  })
})

describe('RISK_META', () => {
  it('has all risk levels', () => {
    expect(Object.keys(RISK_META)).toEqual(['LOW', 'MEDIUM', 'HIGH'])
  })

  it('each risk level has label and className', () => {
    for (const meta of Object.values(RISK_META)) {
      expect(meta.label).toBeTruthy()
      expect(meta.className).toBeTruthy()
    }
  })
})

describe('SORT_OPTIONS', () => {
  it('has 4 sort options', () => {
    expect(SORT_OPTIONS).toHaveLength(4)
  })

  it('each option has value and label', () => {
    for (const opt of SORT_OPTIONS) {
      expect(opt.value).toBeTruthy()
      expect(opt.label).toBeTruthy()
    }
  })

  it('values match ClientSort enum', () => {
    const values = SORT_OPTIONS.map((o) => o.value)
    expect(values).toContain('LAST_VISIT_DESC')
    expect(values).toContain('NAME_ASC')
    expect(values).toContain('SPEND_DESC')
    expect(values).toContain('RATING_DESC')
  })
})

describe('formatRubles', () => {
  it('formats amount with currency symbol', () => {
    const result = formatRubles(5000)
    expect(result).toContain('5')
    expect(result).toContain('\u20BD')
  })
})
