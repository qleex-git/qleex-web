/**
 * CatalogSplitView — desktop split (list + sticky map) with hover-sync.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent, act } from '@testing-library/react'
import React from 'react'
import type { MasterProfileSummary } from '@/types/api'

// MasterCard pulls in next/image, motion, embla, etc. — stub it to a lean node.
vi.mock('@/components/shared/MasterCard', () => ({
  MasterCard: ({ master, index }: { master: MasterProfileSummary; index?: number }) => (
    <div data-testid={`mastercard-${master.id}`} data-index={index}>
      {master.displayName}
    </div>
  ),
}))

import { CatalogSplitView } from '../CatalogSplitView'

function makeMaster(id: string, name: string): MasterProfileSummary {
  return {
    id,
    displayName: name,
    services: [],
  } as unknown as MasterProfileSummary
}

const masters = [makeMaster('a', 'Анна'), makeMaster('b', 'Борис')]

/** A test double for the map column that surfaces hover state into the DOM. */
function makeRenderMap() {
  const spy = vi.fn()
  const renderMap = (args: { activeMasterId: string | null; onMasterHover: (id: string | null) => void }) => {
    spy(args.activeMasterId)
    return (
      <div data-testid="map">
        <span data-testid="map-active">{args.activeMasterId ?? 'none'}</span>
        <button data-testid="pin-b" onClick={() => args.onMasterHover('b')}>
          hover pin b
        </button>
        <button data-testid="pin-clear" onClick={() => args.onMasterHover(null)}>
          clear
        </button>
      </div>
    )
  }
  return { renderMap, spy }
}

describe('CatalogSplitView', () => {
  it('renders the list cards and the map column', () => {
    const { renderMap } = makeRenderMap()
    const { getByTestId } = render(
      <CatalogSplitView masters={masters} onMasterClick={vi.fn()} renderMap={renderMap} />,
    )
    expect(getByTestId('mastercard-a')).toBeInTheDocument()
    expect(getByTestId('mastercard-b')).toBeInTheDocument()
    expect(getByTestId('split-map-column')).toBeInTheDocument()
    expect(getByTestId('map')).toBeInTheDocument()
  })

  it('applies the indexOffset to card global indices', () => {
    const { renderMap } = makeRenderMap()
    const { getByTestId } = render(
      <CatalogSplitView masters={masters} indexOffset={5} onMasterClick={vi.fn()} renderMap={renderMap} />,
    )
    // first card global index = offset + 0
    expect(getByTestId('mastercard-a')).toHaveAttribute('data-index', '5')
    expect(getByTestId('mastercard-b')).toHaveAttribute('data-index', '6')
  })

  it('hovering a card sets the active id and highlights that card', () => {
    const { renderMap } = makeRenderMap()
    const { getByTestId } = render(
      <CatalogSplitView masters={masters} onMasterClick={vi.fn()} renderMap={renderMap} />,
    )
    const cardA = getByTestId('split-card-a')
    expect(cardA).not.toHaveAttribute('data-active')

    act(() => { fireEvent.mouseEnter(cardA) })

    // The active card carries the highlight marker + class.
    expect(cardA).toHaveAttribute('data-active', 'true')
    expect(cardA.className).toMatch(/ring-2/)
    // …and the active id flowed into the map column.
    expect(getByTestId('map-active').textContent).toBe('a')

    act(() => { fireEvent.mouseLeave(cardA) })
    expect(cardA).not.toHaveAttribute('data-active')
    expect(getByTestId('map-active').textContent).toBe('none')
  })

  it('a pin hover from the map highlights the matching list card', () => {
    const { renderMap } = makeRenderMap()
    const { getByTestId } = render(
      <CatalogSplitView masters={masters} onMasterClick={vi.fn()} renderMap={renderMap} />,
    )
    act(() => { fireEvent.click(getByTestId('pin-b')) })
    expect(getByTestId('split-card-b')).toHaveAttribute('data-active', 'true')
    expect(getByTestId('split-card-a')).not.toHaveAttribute('data-active')

    act(() => { fireEvent.click(getByTestId('pin-clear')) })
    expect(getByTestId('split-card-b')).not.toHaveAttribute('data-active')
  })

  it('keeps a keyboard-focused card highlighted while the mouse hovers another card', () => {
    const { renderMap } = makeRenderMap()
    const { getByTestId } = render(
      <CatalogSplitView masters={masters} onMasterClick={vi.fn()} renderMap={renderMap} />,
    )
    const cardA = getByTestId('split-card-a')
    const cardB = getByTestId('split-card-b')

    act(() => { fireEvent.focus(cardA) })
    expect(cardA).toHaveAttribute('data-active', 'true')

    // Mouse over B, then leave. A never blurred, so its focus ring must survive
    // (the hover/focus-conflation bug cleared it via B's mouseleave).
    act(() => { fireEvent.mouseEnter(cardB) })
    expect(cardB).toHaveAttribute('data-active', 'true')
    act(() => { fireEvent.mouseLeave(cardB) })
    expect(cardB).not.toHaveAttribute('data-active')
    expect(cardA).toHaveAttribute('data-active', 'true')
  })

  it('progressively reveals cards past the initial window', () => {
    const many = Array.from({ length: 30 }, (_, i) => makeMaster(`m${i}`, `M${i}`))
    const { renderMap } = makeRenderMap()
    const { getByTestId, queryByTestId } = render(
      <CatalogSplitView masters={many} onMasterClick={vi.fn()} renderMap={renderMap} />,
    )
    expect(getByTestId('mastercard-m0')).toBeInTheDocument()
    expect(queryByTestId('mastercard-m24')).toBeNull() // beyond the initial 24
    act(() => { fireEvent.click(getByTestId('split-show-more')) })
    expect(getByTestId('mastercard-m24')).toBeInTheDocument()
  })

  it('calls onMasterClick with the global index when a card is clicked', () => {
    const onMasterClick = vi.fn()
    const { renderMap } = makeRenderMap()
    const { getByTestId } = render(
      <CatalogSplitView masters={masters} indexOffset={2} onMasterClick={onMasterClick} renderMap={renderMap} />,
    )
    act(() => { fireEvent.click(getByTestId('split-card-b')) })
    expect(onMasterClick).toHaveBeenCalledWith('b', 3)
  })

  it('renders the empty state (no columns) when the list is empty', () => {
    const { renderMap, spy } = makeRenderMap()
    const { getByTestId, queryByTestId } = render(
      <CatalogSplitView
        masters={[]}
        onMasterClick={vi.fn()}
        renderMap={renderMap}
        emptyState={<div data-testid="empty">Нет мастеров</div>}
      />,
    )
    expect(getByTestId('empty')).toBeInTheDocument()
    // No list column and no map when empty.
    expect(queryByTestId('split-map-column')).toBeNull()
    expect(spy).not.toHaveBeenCalled()
  })
})
