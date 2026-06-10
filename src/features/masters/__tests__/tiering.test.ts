import { describe, it, expect } from 'vitest'
import { groupByMatchTier, normalizeMatchTier, tierDividerLabel } from '../tiering'

const m = (id: string, matchTier?: number | null) => ({ id, matchTier })

describe('normalizeMatchTier', () => {
  it('treats missing / null / sub-1 tiers as tier 1', () => {
    expect(normalizeMatchTier(undefined)).toBe(1)
    expect(normalizeMatchTier(null)).toBe(1)
    expect(normalizeMatchTier(0)).toBe(1)
    expect(normalizeMatchTier(1)).toBe(1)
  })

  it('clamps anything above 3 to tier 3', () => {
    expect(normalizeMatchTier(2)).toBe(2)
    expect(normalizeMatchTier(3)).toBe(3)
    expect(normalizeMatchTier(7)).toBe(3)
  })
})

describe('groupByMatchTier', () => {
  it('splits a sorted tiered list into one group per tier', () => {
    const groups = groupByMatchTier([m('a', 1), m('b', 1), m('c', 2), m('d', 3), m('e', 3)])
    expect(groups.map((g) => g.tier)).toEqual([1, 2, 3])
    expect(groups.map((g) => g.items.map((i) => i.id))).toEqual([['a', 'b'], ['c'], ['d', 'e']])
  })

  it('items without matchTier join tier 1', () => {
    const groups = groupByMatchTier([m('a'), m('b', null), m('c', 2)])
    expect(groups.map((g) => g.tier)).toEqual([1, 2])
    expect(groups[0]!.items.map((i) => i.id)).toEqual(['a', 'b'])
  })

  it('a list starting at tier 2 or 3 still yields that group first (top divider)', () => {
    expect(groupByMatchTier([m('a', 2), m('b', 3)]).map((g) => g.tier)).toEqual([2, 3])
    expect(groupByMatchTier([m('a', 3)]).map((g) => g.tier)).toEqual([3])
  })

  it('groups by transitions between consecutive items (client-filtered lists stay correct)', () => {
    // listingType client filter removes items but preserves order, so runs stay
    // monotonic; grouping must not re-sort or merge across a transition.
    const groups = groupByMatchTier([m('a', 1), m('b', 2), m('c', 2)])
    expect(groups.map((g) => g.items.length)).toEqual([1, 2])
  })

  it('empty list yields no groups', () => {
    expect(groupByMatchTier([])).toEqual([])
  })
})

describe('tierDividerLabel', () => {
  it('tier 1 has no divider', () => {
    expect(tierDividerLabel(1, 'Маникюр')).toBeNull()
  })

  it('tier 2 names the category', () => {
    expect(tierDividerLabel(2, 'Маникюр')).toBe('Далее — другие мастера категории «Маникюр»')
  })

  it('tier 3 is the other-cities divider', () => {
    expect(tierDividerLabel(3, 'Маникюр')).toBe('Мастера в других городах')
  })
})
