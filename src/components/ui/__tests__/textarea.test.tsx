import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React from 'react'

import { Textarea } from '../textarea'

/**
 * `ui/textarea` is the declared TWIN of `ui/input`: same shape language, same
 * tokens, and — the part that actually matters — the same a11y contract, where
 * `aria-invalid` / `aria-describedby` are derived from `error` / `errorId` so
 * correctness is opt-OUT rather than opt-in. If this file goes green while
 * input.tsx's contract changes, the two have diverged and the system is broken.
 */
describe('ui/Textarea — a11y contract (mirrors ui/Input)', () => {
  it('renders a bare textarea with no aria noise when no error is passed', () => {
    render(<Textarea aria-label="Заметка" />)
    const el = screen.getByLabelText('Заметка')
    expect(el.tagName).toBe('TEXTAREA')
    expect(el).not.toHaveAttribute('aria-invalid')
    expect(el).not.toHaveAttribute('aria-describedby')
    expect(el).toHaveAttribute('data-slot', 'textarea')
  })

  it('a truthy `error` sets aria-invalid without the caller doing it', () => {
    render(<Textarea aria-label="Заметка" error="Слишком коротко" />)
    expect(screen.getByLabelText('Заметка')).toHaveAttribute('aria-invalid', 'true')
  })

  it('`error` + `errorId` wires aria-describedby to the message node', () => {
    render(<Textarea aria-label="Заметка" error="Слишком коротко" errorId="note-err" />)
    expect(screen.getByLabelText('Заметка')).toHaveAttribute('aria-describedby', 'note-err')
  })

  it('errorId alone (no error) does NOT point at an empty message node', () => {
    render(<Textarea aria-label="Заметка" errorId="note-err" />)
    expect(screen.getByLabelText('Заметка')).not.toHaveAttribute('aria-describedby')
  })

  it('merges — never replaces — a caller-supplied aria-describedby (hint + error)', () => {
    render(
      <Textarea aria-label="Заметка" error="bad" errorId="note-err" aria-describedby="note-hint" />
    )
    expect(screen.getByLabelText('Заметка')).toHaveAttribute(
      'aria-describedby',
      'note-err note-hint'
    )
  })

  it('an explicit aria-invalid from the caller wins over the derived one', () => {
    render(<Textarea aria-label="Заметка" error="bad" aria-invalid={false} />)
    expect(screen.getByLabelText('Заметка')).toHaveAttribute('aria-invalid', 'false')
  })

  it('forwards native textarea props (rows, maxLength, disabled, value)', () => {
    render(
      <Textarea aria-label="Заметка" rows={5} maxLength={2000} disabled value="x" readOnly />
    )
    const el = screen.getByLabelText('Заметка') as HTMLTextAreaElement
    expect(el.rows).toBe(5)
    expect(el.maxLength).toBe(2000)
    expect(el.disabled).toBe(true)
    expect(el.value).toBe('x')
  })

  it('forwards a ref to the underlying textarea element', () => {
    const ref = React.createRef<HTMLTextAreaElement>()
    render(<Textarea aria-label="Заметка" ref={ref} />)
    expect(ref.current).toBeInstanceOf(HTMLTextAreaElement)
  })
})

describe('ui/Textarea — class contract', () => {
  const cls = (ui: React.ReactElement) => {
    const { container } = render(ui)
    return container.querySelector('textarea')!.className
  }

  it('defaults to the non-resizable, tokenised field surface', () => {
    const c = cls(<Textarea aria-label="a" />)
    expect(c).toContain('resize-none')
    expect(c).toContain('bg-surface-tinted')
    expect(c).toContain('border-border-interactive')
    expect(c).toContain('rounded-xl')
    // Touch target: a two-row field still has to clear the 44px tap minimum.
    expect(c).toContain('min-h-20')
  })

  it('`resize` variant switches the resize utility instead of stacking it', () => {
    const c = cls(<Textarea aria-label="a" resize="vertical" />)
    expect(c).toContain('resize-y')
    expect(c).not.toContain('resize-none')
  })

  /**
   * tailwind-merge only evicts a class when BOTH the variant prefix and the
   * property group match. `resize-none` vs `resize-y` are the same group, so a
   * className override must win — this is the axis that silently broke twice
   * this week (`gap` vs `gap-x`, `aria-checked:bg-*` vs `bg-*`).
   */
  it('className wins over the variant for same-group utilities (tw-merge)', () => {
    const c = cls(<Textarea aria-label="a" className="resize-y bg-card rounded-lg" />)
    expect(c).toContain('resize-y')
    expect(c).not.toContain('resize-none')
    expect(c).toContain('bg-card')
    expect(c).not.toContain('bg-surface-tinted')
    expect(c).toContain('rounded-lg')
    expect(c).not.toContain('rounded-xl')
  })

  it('error styling is driven by the aria-invalid variant, not a conditional class', () => {
    // One source of truth: the caller can set aria-invalid directly (RHF does)
    // and still get the error border, without also passing `error`.
    const c = cls(<Textarea aria-label="a" />)
    expect(c).toContain('aria-invalid:border-state-error')
  })
})

describe('ui/Textarea — iOS zoom floor is NOT duplicated locally', () => {
  /**
   * globals.css already enforces a 16px floor for every `textarea` on coarse
   * pointers with an UNLAYERED rule (it outranks Tailwind utilities). Baking a
   * second `[@media(pointer:coarse)]:text-base` into the primitive would be a
   * duplicate source of truth that can drift. This test pins the division of
   * labour: the CSS owns the floor, the primitive owns the desktop size.
   */
  const globals = readFileSync(
    join(process.cwd(), 'src/app/globals.css'),
    'utf8'
  )

  it('globals.css floors textarea font-size on coarse pointers', () => {
    const block = globals.slice(
      globals.indexOf('@media (pointer: coarse)'),
      globals.indexOf('@custom-variant')
    )
    expect(block).toMatch(/\btextarea\b/)
    expect(block).toContain('font-size: 16px')
  })

  it('the primitive ships text-sm and does not re-declare the coarse bump', () => {
    const { container } = render(<Textarea aria-label="a" />)
    const c = container.querySelector('textarea')!.className
    expect(c).toContain('text-sm')
    expect(c).not.toContain('pointer:coarse')
  })
})
