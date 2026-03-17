import { describe, it, expect } from 'vitest'
import {
  getPaymentBreakdown,
  getPaymentBreakdownLabel,
  getPaymentModeLabel,
  DEFAULT_DEPOSIT_PERCENT_FALLBACK,
} from '../paymentBreakdown'

describe('DEFAULT_DEPOSIT_PERCENT_FALLBACK', () => {
  it('is 0.2', () => {
    expect(DEFAULT_DEPOSIT_PERCENT_FALLBACK).toBe(0.2)
  })
})

describe('getPaymentBreakdown', () => {
  it('DEPOSIT_PLUS_CASH: 20% deposit, 80% cash', () => {
    const b = getPaymentBreakdown(2000, 'DEPOSIT_PLUS_CASH')
    expect(b.mode).toBe('DEPOSIT_PLUS_CASH')
    expect(b.total).toBe(2000)
    expect(b.cardNow).toBe(400)
    expect(b.cardAfter).toBe(0)
    expect(b.cashToMaster).toBe(1600)
  })

  it('FULL_CARD: full amount after visit', () => {
    const b = getPaymentBreakdown(2000, 'FULL_CARD')
    expect(b.mode).toBe('FULL_CARD')
    expect(b.total).toBe(2000)
    expect(b.cardNow).toBe(0)
    expect(b.cardAfter).toBe(2000)
    expect(b.cashToMaster).toBe(0)
  })

  it('defaults to DEPOSIT_PLUS_CASH when mode is null', () => {
    const b = getPaymentBreakdown(1000, null)
    expect(b.mode).toBe('DEPOSIT_PLUS_CASH')
    expect(b.cardNow).toBe(200)
    expect(b.cashToMaster).toBe(800)
  })

  it('defaults to DEPOSIT_PLUS_CASH when mode is undefined', () => {
    const b = getPaymentBreakdown(1000)
    expect(b.mode).toBe('DEPOSIT_PLUS_CASH')
    expect(b.cardNow).toBe(200)
  })

  it('rounds deposit to nearest integer', () => {
    const b = getPaymentBreakdown(1999, 'DEPOSIT_PLUS_CASH')
    expect(b.cardNow).toBe(400) // Math.round(1999 * 0.2) = 400
    expect(b.cashToMaster).toBe(1599)
    expect(b.cardNow + b.cashToMaster).toBe(1999)
  })

  it('respects custom depositPercent', () => {
    const b = getPaymentBreakdown(2000, 'DEPOSIT_PLUS_CASH', 0.3)
    expect(b.cardNow).toBe(600)
    expect(b.cashToMaster).toBe(1400)
  })

  it('handles zero price', () => {
    const b = getPaymentBreakdown(0, 'FULL_CARD')
    expect(b.total).toBe(0)
    expect(b.cardAfter).toBe(0)
  })
})

describe('getPaymentBreakdownLabel', () => {
  it('FULL_CARD label includes total and "после визита"', () => {
    const b = getPaymentBreakdown(2000, 'FULL_CARD')
    const label = getPaymentBreakdownLabel(b)
    expect(label).toContain('2000')
    expect(label).toContain('после визита')
  })

  it('DEPOSIT_PLUS_CASH label includes deposit and cash amounts', () => {
    const b = getPaymentBreakdown(2000, 'DEPOSIT_PLUS_CASH')
    const label = getPaymentBreakdownLabel(b)
    expect(label).toContain('400')
    expect(label).toContain('предоплата')
    expect(label).toContain('1600')
    expect(label).toContain('мастеру')
  })
})

describe('getPaymentModeLabel', () => {
  it('FULL_CARD returns "Картой целиком"', () => {
    expect(getPaymentModeLabel('FULL_CARD')).toBe('Картой целиком')
  })

  it('DEPOSIT_PLUS_CASH returns "Предоплата + наличные"', () => {
    expect(getPaymentModeLabel('DEPOSIT_PLUS_CASH')).toBe('Предоплата + наличные')
  })

  it('null returns null', () => {
    expect(getPaymentModeLabel(null)).toBeNull()
  })

  it('undefined returns null', () => {
    expect(getPaymentModeLabel(undefined)).toBeNull()
  })

  it('unknown string returns null', () => {
    expect(getPaymentModeLabel('CRYPTO')).toBeNull()
  })
})
