import { describe, it, expect, vi, beforeAll } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { TimeInput } from '../TimeInput'

/**
 * The repo deliberately does NOT use the native `<input type="time">` picker
 * (see the comment in globals.css: it renders 12h AM/PM on some iOS Safari /
 * non-WebKit locales and users saw values flip). These tests pin the parts of
 * the custom picker that matter on a phone: 24h presets driven by `step`, and
 * preset rows big enough to hit with a thumb.
 */
// jsdom has no layout, so the dropdown's "scroll the active preset into view"
// effect would throw. Stub it — this is an environment gap, not behaviour.
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
})

describe('TimeInput', () => {
  it('never renders a native time input', () => {
    const { container } = render(<TimeInput value="09:00" onChange={vi.fn()} aria-label="Начало" />)
    expect(container.querySelector('input[type="time"]')).toBeNull()
  })

  it('generates dropdown presets from `step` only (no invalid minutes offered)', () => {
    render(<TimeInput value="09:00" onChange={vi.fn()} step={30} aria-label="Начало" />)
    fireEvent.mouseDown(screen.getByLabelText('Открыть список времени'))
    const presets = screen.getAllByRole('button').filter((b) => /^\d{2}:\d{2}$/.test(b.textContent ?? ''))
    expect(presets).toHaveLength(48)
    expect(presets.every((b) => /:(00|30)$/.test(b.textContent ?? ''))).toBe(true)
  })

  it('preset rows meet the tap-target size on touch screens', () => {
    render(<TimeInput value="09:00" onChange={vi.fn()} aria-label="Начало" />)
    fireEvent.mouseDown(screen.getByLabelText('Открыть список времени'))
    const preset = screen.getAllByRole('button').find((b) => b.textContent === '09:30')!
    expect(preset.className).toMatch(/min-h-\[var\(--tap\)\]/)
  })

  /**
   * The predecessor of these two tests pinned a SILENT clamp: `value="24:00"`
   * was displayed as `23:00` while the parent still held `24:00`. Screen and
   * state disagreed, so the master could save a time they never saw. The
   * component now shows what it was actually given and marks it invalid — the
   * substitution is gone, not merely announced.
   */
  it('shows an out-of-range value verbatim instead of silently substituting one', () => {
    render(<TimeInput value="24:00" onChange={vi.fn()} aria-label="Начало" />)
    expect(screen.getByLabelText('Начало — часы')).toHaveValue('24')
    expect(screen.getByLabelText('Начало — минуты')).toHaveValue('00')
  })

  it('flags an out-of-range value as invalid and explains why', () => {
    render(<TimeInput value="10:99" onChange={vi.fn()} aria-label="Начало" />)
    const hours = screen.getByLabelText('Начало — часы')
    expect(hours).toHaveAttribute('aria-invalid', 'true')
    const describedBy = hours.getAttribute('aria-describedby')!
    expect(document.getElementById(describedBy)?.textContent).toMatch(/00:00.*23:59/)
  })

  it('leaves a valid value unflagged', () => {
    render(<TimeInput value="09:30" onChange={vi.fn()} aria-label="Начало" />)
    expect(screen.getByLabelText('Начало — часы')).not.toHaveAttribute('aria-invalid')
  })

  it('still masks TYPED digits on commit (visible, and emitted to the parent)', () => {
    const onChange = vi.fn()
    render(<TimeInput value="09:00" onChange={onChange} aria-label="Начало" />)
    const hours = screen.getByLabelText('Начало — часы')
    fireEvent.focus(hours)
    fireEvent.change(hours, { target: { value: '99' } })
    expect(onChange).toHaveBeenCalledWith('23:00')
    expect(hours).toHaveValue('23')
  })

  it('forwards aria-invalid / aria-describedby from the parent form', () => {
    render(
      <TimeInput
        value="09:00"
        onChange={vi.fn()}
        aria-label="Начало"
        aria-invalid
        aria-describedby="sched-err"
      />,
    )
    expect(screen.getByLabelText('Начало — часы')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Начало — часы').getAttribute('aria-describedby')).toContain('sched-err')
    expect(screen.getByLabelText('Начало — минуты')).toHaveAttribute('aria-invalid', 'true')
  })

  it('follows the master slot step for the presets it offers', () => {
    render(<TimeInput value="09:00" onChange={vi.fn()} step={15} aria-label="Начало" />)
    fireEvent.mouseDown(screen.getByLabelText('Открыть список времени'))
    const presets = screen.getAllByRole('button').filter((b) => /^\d{2}:\d{2}$/.test(b.textContent ?? ''))
    expect(presets).toHaveLength(96)
    expect(presets.some((b) => b.textContent === '09:15')).toBe(true)
  })

  it('picking a preset emits that exact time', () => {
    const onChange = vi.fn()
    render(<TimeInput value="09:00" onChange={onChange} aria-label="Начало" />)
    fireEvent.mouseDown(screen.getByLabelText('Открыть список времени'))
    fireEvent.mouseDown(screen.getAllByRole('button').find((b) => b.textContent === '09:30')!)
    expect(onChange).toHaveBeenCalledWith('09:30')
  })
})
