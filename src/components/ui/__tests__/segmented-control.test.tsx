import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'

import { SegmentedControl, SegmentedControlItem } from '../segmented-control'

/**
 * The contract under test is the WAI-ARIA radiogroup pattern, not the styling:
 * one tab stop for the whole group, arrows move focus AND selection, Home/End
 * jump to the ends, disabled options are skipped. A `role="radiogroup"` that
 * does not do this is worse than a row of `aria-pressed` buttons, which is
 * exactly the defect this primitive exists to retire.
 */
function Fixture({
  value: initial = 'b',
  onValueChange,
  disabledValue,
}: {
  value?: string
  onValueChange?: (v: string) => void
  disabledValue?: string
}) {
  const [value, setValue] = React.useState(initial)
  return (
    <>
      <button type="button">before</button>
      <SegmentedControl
        aria-label="Режим"
        value={value}
        onValueChange={(v) => {
          setValue(v)
          onValueChange?.(v)
        }}
      >
        <SegmentedControlItem value="a" disabled={disabledValue === 'a'}>
          Первый
        </SegmentedControlItem>
        <SegmentedControlItem value="b" disabled={disabledValue === 'b'}>
          Второй
        </SegmentedControlItem>
        <SegmentedControlItem value="c" disabled={disabledValue === 'c'}>
          Третий
        </SegmentedControlItem>
      </SegmentedControl>
      <button type="button">after</button>
    </>
  )
}

const items = () => screen.getAllByRole('radio')

describe('SegmentedControl', () => {
  it('renders a labelled radiogroup of radios with aria-checked reflecting the value', () => {
    render(<Fixture value="b" />)
    expect(screen.getByRole('radiogroup', { name: 'Режим' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Второй' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'Первый' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('radio', { name: 'Третий' })).toHaveAttribute('aria-checked', 'false')
  })

  it('exposes exactly ONE tab stop — the checked option', () => {
    render(<Fixture value="b" />)
    const [a, b, c] = items()
    expect(a).toHaveAttribute('tabindex', '-1')
    expect(b).toHaveAttribute('tabindex', '0')
    expect(c).toHaveAttribute('tabindex', '-1')
  })

  it('falls back to the first enabled option as the tab stop when nothing is checked', () => {
    render(<Fixture value="zzz-none" />)
    const [a, b, c] = items()
    expect(a).toHaveAttribute('tabindex', '0')
    expect(b).toHaveAttribute('tabindex', '-1')
    expect(c).toHaveAttribute('tabindex', '-1')
  })

  it('Tab enters the group once and Tab again leaves it (roving tab stop)', async () => {
    const user = userEvent.setup()
    render(<Fixture value="b" />)

    await user.tab() // "before"
    await user.tab() // into the group — lands on the checked option
    expect(items()[1]).toHaveFocus()
    await user.tab() // out of the group entirely
    expect(screen.getByRole('button', { name: 'after' })).toHaveFocus()
  })

  it('ArrowRight / ArrowDown move focus AND selection to the next option', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Fixture value="a" onValueChange={onValueChange} />)

    items()[0]!.focus()
    await user.keyboard('{ArrowRight}')
    expect(onValueChange).toHaveBeenLastCalledWith('b')
    expect(items()[1]).toHaveFocus()
    expect(items()[1]).toHaveAttribute('aria-checked', 'true')

    await user.keyboard('{ArrowDown}')
    expect(onValueChange).toHaveBeenLastCalledWith('c')
    expect(items()[2]).toHaveFocus()
  })

  it('ArrowLeft / ArrowUp move backwards and wrap around both ends', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Fixture value="a" onValueChange={onValueChange} />)

    items()[0]!.focus()
    await user.keyboard('{ArrowLeft}') // wraps to the last
    expect(onValueChange).toHaveBeenLastCalledWith('c')
    expect(items()[2]).toHaveFocus()

    await user.keyboard('{ArrowRight}') // wraps back to the first
    expect(onValueChange).toHaveBeenLastCalledWith('a')
    expect(items()[0]).toHaveFocus()

    await user.keyboard('{ArrowUp}')
    expect(onValueChange).toHaveBeenLastCalledWith('c')
  })

  it('Home / End jump to the first and last option', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Fixture value="b" onValueChange={onValueChange} />)

    items()[1]!.focus()
    await user.keyboard('{End}')
    expect(onValueChange).toHaveBeenLastCalledWith('c')
    expect(items()[2]).toHaveFocus()

    await user.keyboard('{Home}')
    expect(onValueChange).toHaveBeenLastCalledWith('a')
    expect(items()[0]).toHaveFocus()
  })

  it('skips disabled options when navigating', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Fixture value="a" onValueChange={onValueChange} disabledValue="b" />)

    items()[0]!.focus()
    await user.keyboard('{ArrowRight}')
    expect(onValueChange).toHaveBeenLastCalledWith('c')
    expect(items()[2]).toHaveFocus()
  })

  it('does not hijack keys it has no business owning (Tab stays a Tab)', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Fixture value="a" onValueChange={onValueChange} />)

    items()[0]!.focus()
    await user.keyboard('{Tab}')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('clicking an option selects it', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Fixture value="a" onValueChange={onValueChange} />)

    await user.click(screen.getByRole('radio', { name: 'Третий' }))
    expect(onValueChange).toHaveBeenCalledWith('c')
  })

  it('a group-level `disabled` disables every option and emits nothing', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(
      <SegmentedControl aria-label="Режим" value="a" onValueChange={onValueChange} disabled>
        <SegmentedControlItem value="a">Первый</SegmentedControlItem>
        <SegmentedControlItem value="b">Второй</SegmentedControlItem>
      </SegmentedControl>
    )
    for (const el of items()) expect(el).toBeDisabled()
    await user.click(screen.getByRole('radio', { name: 'Второй' }))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('carries the design-system markers (data-slot / data-variant) and a focus ring', () => {
    render(
      <SegmentedControl aria-label="Режим" value={1} onValueChange={vi.fn()} variant="enclosed">
        <SegmentedControlItem value={1}>Один</SegmentedControlItem>
      </SegmentedControl>
    )
    const group = screen.getByRole('radiogroup')
    expect(group).toHaveAttribute('data-slot', 'segmented-control')
    expect(group).toHaveAttribute('data-variant', 'enclosed')
    const item = screen.getByRole('radio', { name: 'Один' })
    expect(item).toHaveAttribute('data-slot', 'segmented-control-item')
    expect(item.className).toMatch(/focus-visible:ring/)
  })

  it('supports numeric values without stringifying them at the callback boundary', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(
      <SegmentedControl aria-label="Шаг" value={15} onValueChange={onValueChange}>
        <SegmentedControlItem value={15}>15 мин</SegmentedControlItem>
        <SegmentedControlItem value={30}>30 мин</SegmentedControlItem>
      </SegmentedControl>
    )
    await user.click(screen.getByRole('radio', { name: '30 мин' }))
    expect(onValueChange).toHaveBeenCalledWith(30)

    // …and through the keyboard path, which is where a DOM round-trip would
    // silently turn 30 into "30".
    onValueChange.mockClear()
    items()[0]!.focus()
    await user.keyboard('{ArrowRight}')
    expect(onValueChange).toHaveBeenCalledWith(30)
  })
})
