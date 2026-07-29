import { describe, it, expect } from 'vitest'
import { normalizeEmail, isValidEmail } from '../email'

const NBSP = '\u00A0'
const ZWSP = '\u200B'
const BOM = '\uFEFF'

describe('normalizeEmail', () => {
  it('leaves a clean address untouched', () => {
    expect(normalizeEmail('user@example.com')).toBe('user@example.com')
  })

  it('strips the trailing space a mobile keyboard suggestion appends', () => {
    expect(normalizeEmail('user@example.com ')).toBe('user@example.com')
  })

  it('strips leading whitespace and newlines from a paste', () => {
    expect(normalizeEmail(' \n user@example.com \t')).toBe('user@example.com')
  })

  it('strips invisible characters (NBSP, zero-width, BOM)', () => {
    expect(normalizeEmail(`us${ZWSP}er@ex${NBSP}ample.com${BOM}`)).toBe('user@example.com')
  })

  it('strips a mailto: prefix handed over on paste', () => {
    expect(normalizeEmail('mailto:user@example.com')).toBe('user@example.com')
  })

  it('preserves case — the local part is case-sensitive per RFC 5321', () => {
    expect(normalizeEmail('User.Name@Example.com')).toBe('User.Name@Example.com')
  })
})

describe('isValidEmail', () => {
  it('accepts a clean address', () => {
    expect(isValidEmail('user@example.com')).toBe(true)
  })

  // The reported bug: the CTA stayed disabled on an address that looked perfect.
  it.each([
    ['trailing space', 'user@example.com '],
    ['leading space', ' user@example.com'],
    ['NBSP inside', `user@exam${NBSP}ple.com`],
    ['zero-width inside', `user@exam${ZWSP}ple.com`],
    ['newline from paste', 'user@example.com\n'],
  ])('accepts an address with %s', (_label, value) => {
    expect(isValidEmail(value)).toBe(true)
  })

  it.each([
    ['empty', ''],
    ['whitespace only', '   '],
    ['no @', 'userexample.com'],
    ['no TLD', 'user@example'],
  ])('rejects %s', (_label, value) => {
    expect(isValidEmail(value)).toBe(false)
  })
})
