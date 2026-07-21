import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { twMerge } from 'tailwind-merge'

/**
 * Guard for a defect that NO class-string assertion and no jsdom render can catch,
 * because it is created by the seam between two components.
 *
 * `Card` (components/ui/card.tsx) always carries `flex flex-col … gap-0` in its base.
 * When it is given its own `className` it merges through `cn()` → tailwind-merge, so a
 * conflicting utility wins deterministically. When it is given `asChild`, Radix `Slot`
 * merges className by plain CONCATENATION instead:
 *
 *     // node_modules/@radix-ui/react-slot/dist/index.mjs
 *     className: [slotPropValue, childPropValue].filter(Boolean).join(" ")
 *
 * so both class strings survive. `flex-col` from the card and `items-center gap-3`
 * from the child are DIFFERENT CSS properties — nothing cancels `flex-col`, and the
 * child renders as a vertical stack. Where they are the same property (`gap-0` vs
 * `gap-3`) the winner is decided by rule order in the generated stylesheet, not by
 * the order of the class names. Both outcomes are invisible to jsdom.
 *
 * Two layers below: the detector is proven against the exact regression, then run
 * across the repo.
 */

/** Utilities that would fight `Card`'s own `flex flex-col … gap-0` base. */
const LAYOUT_UTILITY =
  /^(flex|grid|inline-flex|inline-grid|block|flex-(?:row|col)(?:-reverse)?|gap-\S+|items-\S+|justify-\S+|space-[xy]-\S+)$/

/** `<Card … asChild …>` immediately followed by its single JSX child element. */
const CARD_ASCHILD_CHILD = /<Card\b[^>]*\basChild\b[^>]*>\s*<([A-Za-z][\w.]*)((?:[^>]|\n)*?)>/g

export interface Leak {
  child: string
  classes: string[]
}

/**
 * Every class string the child's `className` can contribute, flattened.
 *
 * A bare literal (`className="flex …"`) is the easy half. The half this gate
 * missed for a while is the repo's STANDARD form — `className={cn('flex
 * items-center gap-3', cond && 'gap-1')}` — where the utilities live in
 * arguments of a call, possibly several of them, possibly in ternary branches.
 * So: take the whole braced expression (brace-balanced, so `${…}` inside a
 * template literal doesn't cut it short) and harvest EVERY string literal in
 * it. Over-collecting is the safe direction for a gate — a conditional class
 * still reaches the DOM in the branch that sets it.
 */
function classNameLiterals(attrs: string): string {
  const at = attrs.indexOf('className=')
  if (at === -1) return ''
  const rest = attrs.slice(at + 'className='.length)
  const LITERALS = /(["'`])((?:\\.|(?!\1)[\s\S])*)\1/g

  if (!rest.startsWith('{')) {
    // className="…" / className='…' — the first literal only; anything after it
    // belongs to the NEXT attribute.
    return LITERALS.exec(rest)?.[2] ?? ''
  }
  let depth = 0
  let end = rest.length
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '{') depth++
    else if (rest[i] === '}' && --depth === 0) { end = i; break }
  }
  return [...rest.slice(1, end).matchAll(LITERALS)].map((m) => m[2]).join(' ')
}

export function findAsChildLayoutLeaks(source: string): Leak[] {
  const leaks: Leak[] = []
  for (const match of source.matchAll(CARD_ASCHILD_CHILD)) {
    const className = classNameLiterals(match[2] ?? '')
    const classes = className
      .split(/\s+/)
      .filter(Boolean)
      .filter(c => LAYOUT_UTILITY.test(c.replace(/^(?:sm|md|lg|xl|2xl):/, '')))
    if (classes.length) leaks.push({ child: match[1] ?? '?', classes })
  }
  return leaks
}

describe('findAsChildLayoutLeaks (detector)', () => {
  it('flags the exact regression it exists for', () => {
    // Verbatim shape of the select-all row in the client-import wizard before the fix.
    const regression = `
      <Card asChild variant="tinted" padding="none">
        <label htmlFor="import-select-all" className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-xs">
      `
    const leaks = findAsChildLayoutLeaks(regression)
    expect(leaks).toHaveLength(1)
    expect(leaks[0]!.child).toBe('label')
    expect(leaks[0]!.classes).toEqual(expect.arrayContaining(['flex', 'items-center', 'gap-3']))
  })

  /**
   * The form the detector used to walk straight past: this repo composes almost
   * every className through `cn(...)`, so `className={cn('flex items-center …')}`
   * — not a bare literal — is THE shape that produces the leak this gate exists
   * for. Matching only `className={"…` made the gate pass by not looking.
   */
  it('flags the leak when the classes are inside cn() — the repo’s standard form', () => {
    const viaCn = `
      <Card asChild variant="tinted" padding="none">
        <div className={cn('flex items-center gap-3 px-4', selected && 'bg-primary/10')}>
      `
    const leaks = findAsChildLayoutLeaks(viaCn)
    expect(leaks).toHaveLength(1)
    expect(leaks[0]!.child).toBe('div')
    expect(leaks[0]!.classes).toEqual(expect.arrayContaining(['flex', 'items-center', 'gap-3']))
  })

  it('reads every literal segment of cn(), not just the first', () => {
    const viaCn = `
      <Card asChild>
        <button className={cn('rounded-xl px-3', isWide ? 'grid grid-cols-2' : 'text-sm')}>
      `
    const leaks = findAsChildLayoutLeaks(viaCn)
    expect(leaks).toHaveLength(1)
    expect(leaks[0]!.classes).toEqual(expect.arrayContaining(['grid']))
  })

  it('allows a child that brings no layout of its own (the safe convention)', () => {
    const safe = `
      <Card asChild variant="flat" padding="sm">
        <section className="scroll-mt-4 text-left">
      `
    expect(findAsChildLayoutLeaks(safe)).toEqual([])
  })

  it('allows a plain (non-asChild) Card, where cn()/tailwind-merge resolves conflicts', () => {
    const merged = `<Card variant="flat" padding="sm" className="grid gap-2 md:grid-cols-2">`
    expect(findAsChildLayoutLeaks(merged)).toEqual([])
  })
})

describe('no <Card asChild> in the repo hands its child a conflicting layout', () => {
  const files = execSync("find src -name '*.tsx' -not -path '*__tests__*'")
    .toString()
    .trim()
    .split('\n')
    .filter(Boolean)

  it('holds across every source file', () => {
    const offenders = files.flatMap(file => {
      const leaks = findAsChildLayoutLeaks(readFileSync(file, 'utf8'))
      return leaks.map(l => `${file}: <${l.child}> brings ${l.classes.join(' ')}`)
    })
    expect(offenders).toEqual([])
  })
})

/**
 * The sibling half of the same seam: a plain `<Card className=…>` DOES go through
 * tailwind-merge, but tailwind-merge only resolves conflicts WITHIN a class group.
 * `gap-0` (group `gap`) and `gap-x-3` (group `gap-x`) are different groups, so both
 * survive and `gap` vs `column-gap` is again decided by stylesheet order.
 */
describe('Card className overrides resolve deterministically', () => {
  const CARD_BASE = 'flex flex-col rounded-2xl border border-rest bg-card text-card-foreground'

  function merge(className: string, padding = 'p-4', gap = 'gap-0') {
    return twMerge([CARD_BASE, 'shadow-none', padding, gap, className].filter(Boolean).join(' ')).split(/\s+/)
  }

  it('detects the shorthand-vs-longhand gap trap', () => {
    const tokens = merge('grid gap-x-3 gap-y-1.5')
    expect(tokens).toContain('gap-0')   // survives — different class group
    expect(tokens).toContain('gap-x-3') // …and competes with it
  })

  it.each([
    ['import mapping card', 'grid gap-2 md:grid-cols-[1fr_1fr_minmax(11rem,1fr)] md:items-center md:gap-3'],
    ['import preview row', 'grid grid-cols-[auto_1fr] items-start gap-2 text-sm md:grid-cols-[auto_1fr_1fr_auto] md:items-center'],
    ['analytics service card', ''],
  ])('%s leaves no competing declaration', (_name, className) => {
    const tokens = merge(className)
    // One display wins outright.
    expect(tokens.includes('flex') && tokens.includes('grid')).toBe(false)
    // Never a gap shorthand next to a gap longhand.
    expect(tokens.includes('gap-0') && tokens.some(t => /^gap-[xy]-/.test(t))).toBe(false)
  })
})
