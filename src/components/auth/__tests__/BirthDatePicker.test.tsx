import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import {
  BirthDatePicker,
  applyMask,
  isoToMasked,
  parseMasked,
  positionAfterNthDigit,
} from '../BirthDatePicker'

// Fixed today so test assertions don't drift with real-time clock.
const TODAY = new Date('2026-05-24T12:00:00Z')
const startMonth = new Date('1905-05-24T00:00:00Z') // 121 yrs
const endMonth = new Date('2008-05-24T00:00:00Z') // 18 yrs

describe('BirthDatePicker — pure helpers', () => {
  describe('applyMask', () => {
    it('progressive mask shapes', () => {
      expect(applyMask('')).toBe('')
      expect(applyMask('1')).toBe('1')
      expect(applyMask('15')).toBe('15')
      expect(applyMask('150')).toBe('15.0')
      expect(applyMask('1501')).toBe('15.01')
      expect(applyMask('15011')).toBe('15.01.1')
      expect(applyMask('15011985')).toBe('15.01.1985')
    })

    it('caps at 8 input digits (10 output chars)', () => {
      expect(applyMask('150119850')).toBe('15.01.1985')
      expect(applyMask('150119851234')).toBe('15.01.1985')
    })
  })

  describe('isoToMasked', () => {
    it('returns DD.MM.YYYY for valid ISO', () => {
      expect(isoToMasked('1985-01-15')).toBe('15.01.1985')
      expect(isoToMasked('2000-12-31')).toBe('31.12.2000')
    })

    it('returns empty for null/undefined/empty', () => {
      expect(isoToMasked(null)).toBe('')
      expect(isoToMasked(undefined)).toBe('')
      expect(isoToMasked('')).toBe('')
    })

    it('returns empty for malformed ISO (LOW-1 fix — guards external input)', () => {
      expect(isoToMasked('foo')).toBe('')
      expect(isoToMasked('2024-1')).toBe('')
      expect(isoToMasked('20-24-15')).toBe('') // wrong segment widths
      expect(isoToMasked('not-a-date')).toBe('')
      expect(isoToMasked('1985/01/15')).toBe('')
    })
  })

  describe('positionAfterNthDigit', () => {
    it('locates the position right after the Nth digit', () => {
      expect(positionAfterNthDigit('15.01.1985', 1)).toBe(1) // after "1"
      expect(positionAfterNthDigit('15.01.1985', 2)).toBe(2) // after "15"
      expect(positionAfterNthDigit('15.01.1985', 3)).toBe(4) // after "15.0"
      expect(positionAfterNthDigit('15.01.1985', 4)).toBe(5) // after "15.01"
      expect(positionAfterNthDigit('15.01.1985', 8)).toBe(10) // after full
    })

    it('clamps at 0 for n <= 0', () => {
      expect(positionAfterNthDigit('15.01.1985', 0)).toBe(0)
      expect(positionAfterNthDigit('15.01.1985', -1)).toBe(0)
    })

    it('returns text length when n exceeds digit count', () => {
      expect(positionAfterNthDigit('15.01', 9)).toBe(5)
    })
  })

  describe('parseMasked', () => {
    const ctx = { today: TODAY, startMonth, endMonth }

    it('empty input → kind=empty, no message', () => {
      const r = parseMasked('', ctx)
      expect(r.kind).toBe('empty')
      expect(r.message).toBeNull()
      expect(r.iso).toBeNull()
    })

    it('partial input → kind=partial, hint shown', () => {
      const r = parseMasked('15.01', ctx)
      expect(r.kind).toBe('partial')
      expect(r.message).toBe('Введите дату полностью')
      expect(r.tone).toBe('muted')
      expect(r.iso).toBeNull()
    })

    it('impossible date (32.13.1985) → kind=invalid-format, error', () => {
      const r = parseMasked('32.13.1985', ctx)
      expect(r.kind).toBe('invalid-format')
      expect(r.message).toBe('Такой даты не существует')
      expect(r.tone).toBe('error')
      expect(r.iso).toBeNull()
    })

    it('Feb 31 silently normalised → caught as invalid-format', () => {
      // 31.02 doesn't exist; date-fns parse may yield Mar 03 — our
      // format-roundtrip check rejects it.
      const r = parseMasked('31.02.1990', ctx)
      expect(r.kind).toBe('invalid-format')
    })

    it('under 18 → kind=underage, dedicated message', () => {
      const r = parseMasked('15.01.2015', ctx) // 11 yrs old in 2026
      expect(r.kind).toBe('underage')
      expect(r.message).toMatch(/18 лет/)
    })

    it('over 121 (year before 1905) → kind=overage, dedicated message', () => {
      // MEDIUM-2 fix: separate copy for impossibly-old vs underage.
      const r = parseMasked('15.01.1500', ctx)
      expect(r.kind).toBe('overage')
      expect(r.message).toBe('Проверьте год рождения')
      expect(r.tone).toBe('error')
    })

    it('valid in range → kind=valid, emits ISO + age', () => {
      const r = parseMasked('15.01.1985', ctx) // 41 yrs old in 2026
      expect(r.kind).toBe('valid')
      expect(r.iso).toBe('1985-01-15')
      expect(r.tone).toBe('success')
      expect(r.message).toMatch(/Вам 41 год ✓/)
    })

    it('exactly 18 → valid', () => {
      const r = parseMasked('24.05.2008', ctx) // born exactly 18 yrs ago today
      expect(r.kind).toBe('valid')
    })
  })
})

describe('BirthDatePicker — component', () => {
  function Harness({ onChange }: { onChange?: (iso: string | null) => void }) {
    const [value, setValue] = useState<string | null>(null)
    return (
      <BirthDatePicker
        value={value}
        onChange={(iso) => {
          setValue(iso)
          onChange?.(iso)
        }}
        today={TODAY}
      />
    )
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders label + input + calendar trigger', () => {
    render(<Harness />)
    expect(screen.getByText('Дата рождения')).toBeInTheDocument()
    expect(screen.getByTestId('birth-date-picker')).toBeInTheDocument()
    expect(screen.getByTestId('birth-date-picker-trigger')).toBeInTheDocument()
  })

  it('typing 15011985 emits ISO 1985-01-15', async () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    const input = screen.getByTestId('birth-date-picker') as HTMLInputElement
    const user = userEvent.setup({ delay: null })
    await user.type(input, '15011985')
    expect(onChange).toHaveBeenLastCalledWith('1985-01-15')
    expect(input.value).toBe('15.01.1985')
  })

  it('typing partial date emits null + shows partial hint', async () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    const input = screen.getByTestId('birth-date-picker') as HTMLInputElement
    const user = userEvent.setup({ delay: null })
    await user.type(input, '15')
    // Component emits null for partial state. onChange may be called
    // with null or not at all (value already null) — assert no ISO
    // was emitted instead.
    expect(onChange).not.toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/))
    expect(screen.getByText('Введите дату полностью')).toBeInTheDocument()
  })

  it('typing impossible date shows error', async () => {
    render(<Harness />)
    const user = userEvent.setup({ delay: null })
    await user.type(screen.getByTestId('birth-date-picker'), '32132025')
    expect(screen.getByText('Такой даты не существует')).toBeInTheDocument()
  })

  it('typing under-18 date shows underage error', async () => {
    render(<Harness />)
    const user = userEvent.setup({ delay: null })
    await user.type(screen.getByTestId('birth-date-picker'), '01012020')
    expect(screen.getByText(/Регистрация доступна с 18 лет/)).toBeInTheDocument()
  })

  it('typing over-max-age date shows overage error (MEDIUM-2 fix)', async () => {
    render(<Harness />)
    const user = userEvent.setup({ delay: null })
    await user.type(screen.getByTestId('birth-date-picker'), '01011800')
    expect(screen.getByText('Проверьте год рождения')).toBeInTheDocument()
  })

  it('valid DOB shows success «Вам N лет ✓»', async () => {
    render(<Harness />)
    const user = userEvent.setup({ delay: null })
    await user.type(screen.getByTestId('birth-date-picker'), '15011985')
    expect(screen.getByText(/Вам 41 год ✓/)).toBeInTheDocument()
  })

  it('input has aria-required="true" + autoComplete="bday" (WCAG / autofill)', () => {
    render(<Harness />)
    const input = screen.getByTestId('birth-date-picker')
    expect(input).toHaveAttribute('aria-required', 'true')
    expect(input).toHaveAttribute('autocomplete', 'bday')
    expect(input).toHaveAttribute('inputmode', 'numeric')
  })

  it('ISO browser autofill (YYYY-MM-DD) is reordered correctly (HIGH-1 fix)', () => {
    const onChange = vi.fn()
    function HarnessRef() {
      const [value, setValue] = useState<string | null>(null)
      return (
        <BirthDatePicker
          value={value}
          onChange={(iso) => {
            setValue(iso)
            onChange(iso)
          }}
          today={TODAY}
        />
      )
    }
    render(<HarnessRef />)
    const input = screen.getByTestId('birth-date-picker') as HTMLInputElement
    // Simulate browser autofill writing ISO directly into the input.
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value',
    )?.set
    act(() => {
      nativeInputValueSetter?.call(input, '1985-01-15')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(onChange).toHaveBeenLastCalledWith('1985-01-15')
    expect(input.value).toBe('15.01.1985')
  })

  it('backspace from a valid date deletes one char, not the whole field', async () => {
    // Regression: typing a valid date emits ISO, parent echoes value
    // back, the prop-sync block was unconditionally re-masking from
    // value=null and wiping the in-progress text. After fix, backspace
    // should leave the user with the partial digits.
    render(<Harness />)
    const input = screen.getByTestId('birth-date-picker') as HTMLInputElement
    const user = userEvent.setup({ delay: null })
    await user.type(input, '15011985')
    expect(input.value).toBe('15.01.1985')
    await user.type(input, '{Backspace}')
    expect(input.value).toBe('15.01.198')
  })
})
