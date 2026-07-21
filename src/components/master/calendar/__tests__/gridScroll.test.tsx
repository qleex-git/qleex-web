import { describe, it, expect, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React, { useRef } from 'react'

import { GridEdgeHint, useSyncedGridScroll } from '../gridScroll'

/**
 * Фаза 4 — `GridEdgeHint` был чисто зрительным аффордансом: сам градиент
 * `aria-hidden`, а скроллируемый контейнер не имел `tabIndex`, роли и имени.
 * То есть прокрутить сетку с клавиатуры было нельзя, и о продолжении справа
 * скринридер не узнавал.
 */

function stubOverflow(scrollWidth: number, clientWidth: number) {
  const sw = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollWidth')
  const cw = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'scrollWidth', { configurable: true, get: () => scrollWidth })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => clientWidth })
  return () => {
    if (sw) Object.defineProperty(HTMLElement.prototype, 'scrollWidth', sw)
    if (cw) Object.defineProperty(HTMLElement.prototype, 'clientWidth', cw)
  }
}

let restore: (() => void) | null = null
afterEach(() => { restore?.(); restore = null })

function Harness() {
  const ref = useRef<HTMLDivElement>(null)
  const { onBodyScroll, canScrollX, scrollRegionProps } = useSyncedGridScroll(ref, 'Сетка расписания')
  return (
    <div className="relative">
      <div ref={ref} data-testid="body" onScroll={onBodyScroll} {...scrollRegionProps}>
        <div style={{ width: 1200 }}>grid</div>
      </div>
      {canScrollX && <GridEdgeHint testId="hint" descriptionId={scrollRegionProps['aria-describedby']} />}
    </div>
  )
}

describe('useSyncedGridScroll — keyboard + screen-reader affordance', () => {
  it('makes the overflowing grid a focusable, named region', () => {
    restore = stubOverflow(1200, 300)

    render(<Harness />)

    const body = screen.getByTestId('body')
    expect(body).toHaveAttribute('tabindex', '0')
    expect(body).toHaveAttribute('role', 'region')
    expect(body).toHaveAccessibleName('Сетка расписания')
    // The edge gradient itself is decorative; the announcement must come from
    // real text the region points at.
    expect(body).toHaveAccessibleDescription(/прокрут/i)
  })

  it('does not add a phantom tab stop when the grid fits', () => {
    restore = stubOverflow(300, 300)

    render(<Harness />)

    const body = screen.getByTestId('body')
    expect(body).not.toHaveAttribute('tabindex')
    expect(screen.queryByTestId('hint')).not.toBeInTheDocument()
  })

  it('keeps the gradient itself out of the a11y tree', () => {
    restore = stubOverflow(1200, 300)

    render(<Harness />)

    const gradient = screen.getByTestId('hint').querySelector('[aria-hidden="true"]')
    expect(gradient).not.toBeNull()
  })
})
