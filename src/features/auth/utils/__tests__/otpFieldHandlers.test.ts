import type React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { isValidEmail, makeOtpHandlers } from '../otpFieldHandlers'

describe('isValidEmail', () => {
  it('accepts a typical email', () => {
    expect(isValidEmail('user@example.com')).toBe(true)
  })

  it('rejects empty string', () => {
    expect(isValidEmail('')).toBe(false)
  })

  it('rejects missing @ sign', () => {
    expect(isValidEmail('userexample.com')).toBe(false)
  })

  it('rejects missing TLD', () => {
    expect(isValidEmail('user@example')).toBe(false)
  })

  // Deliberately inverted (2026-07): whitespace is now stripped before the
  // shape check. A mobile keyboard suggestion appends a trailing space, and
  // rejecting it dead-locked the "Получить код" button with no error shown.
  // Full normalisation contract: lib/__tests__/email.test.ts.
  it('accepts an address carrying stray whitespace', () => {
    expect(isValidEmail('user @example.com')).toBe(true)
    expect(isValidEmail('user@example.com ')).toBe(true)
  })
})

describe('makeOtpHandlers', () => {
  function makeRefs(): React.MutableRefObject<(HTMLInputElement | null)[]> {
    return { current: Array.from({ length: 6 }, () => ({ focus: vi.fn() }) as unknown as HTMLInputElement) }
  }

  it('onChange — single digit lands at the right index + auto-advances focus', () => {
    const setValues = vi.fn()
    const onComplete = vi.fn()
    const refs = makeRefs()
    const values = ['', '', '', '', '', '']
    const handlers = makeOtpHandlers(values, setValues, refs, onComplete)

    handlers.onChange(0, '5')

    expect(setValues).toHaveBeenCalledWith(['5', '', '', '', '', ''])
    expect(refs.current[1]?.focus).toHaveBeenCalledTimes(1)
    expect(onComplete).not.toHaveBeenCalled()
  })

  it('onChange — non-digit input is silently rejected', () => {
    const setValues = vi.fn()
    const onComplete = vi.fn()
    const handlers = makeOtpHandlers(['', '', '', '', '', ''], setValues, makeRefs(), onComplete)

    handlers.onChange(0, 'A')

    expect(setValues).not.toHaveBeenCalled()
    expect(onComplete).not.toHaveBeenCalled()
  })

  it('onChange — completing the 6th digit fires onComplete with the full code', () => {
    const setValues = vi.fn()
    const onComplete = vi.fn()
    const values = ['1', '2', '3', '4', '5', '']
    const handlers = makeOtpHandlers(values, setValues, makeRefs(), onComplete)

    handlers.onChange(5, '6')

    expect(setValues).toHaveBeenCalledWith(['1', '2', '3', '4', '5', '6'])
    expect(onComplete).toHaveBeenCalledWith('123456')
  })

  it('onKeyDown Backspace on empty cell focuses the previous cell', () => {
    const setValues = vi.fn()
    const onComplete = vi.fn()
    const refs = makeRefs()
    const handlers = makeOtpHandlers(['1', '', '', '', '', ''], setValues, refs, onComplete)

    handlers.onKeyDown(1, { key: 'Backspace' } as React.KeyboardEvent)

    expect(refs.current[0]?.focus).toHaveBeenCalledTimes(1)
  })

  it('onKeyDown Backspace on filled cell does NOT focus previous (lets browser handle delete)', () => {
    const setValues = vi.fn()
    const onComplete = vi.fn()
    const refs = makeRefs()
    const handlers = makeOtpHandlers(['1', '2', '', '', '', ''], setValues, refs, onComplete)

    handlers.onKeyDown(1, { key: 'Backspace' } as React.KeyboardEvent)

    expect(refs.current[0]?.focus).not.toHaveBeenCalled()
  })

  it('onPaste — full 6-digit paste fills all cells + fires onComplete', () => {
    const setValues = vi.fn()
    const onComplete = vi.fn()
    const refs = makeRefs()
    const handlers = makeOtpHandlers(['', '', '', '', '', ''], setValues, refs, onComplete)

    handlers.onPaste({
      preventDefault: vi.fn(),
      clipboardData: { getData: () => '987654' },
    } as unknown as React.ClipboardEvent)

    expect(setValues).toHaveBeenCalledWith(['9', '8', '7', '6', '5', '4'])
    expect(refs.current[5]?.focus).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledWith('987654')
  })

  it('onPaste — non-digits stripped, only fires when 6 digits land', () => {
    const setValues = vi.fn()
    const onComplete = vi.fn()
    const handlers = makeOtpHandlers(['', '', '', '', '', ''], setValues, makeRefs(), onComplete)

    handlers.onPaste({
      preventDefault: vi.fn(),
      clipboardData: { getData: () => '12-34-56-extra' },
    } as unknown as React.ClipboardEvent)

    expect(setValues).toHaveBeenCalledWith(['1', '2', '3', '4', '5', '6'])
    expect(onComplete).toHaveBeenCalledWith('123456')
  })

  it('onPaste — short paste (<6 digits) does nothing', () => {
    const setValues = vi.fn()
    const onComplete = vi.fn()
    const handlers = makeOtpHandlers(['', '', '', '', '', ''], setValues, makeRefs(), onComplete)

    handlers.onPaste({
      preventDefault: vi.fn(),
      clipboardData: { getData: () => '123' },
    } as unknown as React.ClipboardEvent)

    expect(setValues).not.toHaveBeenCalled()
    expect(onComplete).not.toHaveBeenCalled()
  })
})
