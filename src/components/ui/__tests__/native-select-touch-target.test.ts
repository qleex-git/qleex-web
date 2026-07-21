import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { join } from 'node:path'

/**
 * Phase-2 decided that `ui/select` is NOT the answer everywhere: a Radix
 * listbox inside a bottom sheet fights the sheet's drag gesture, cannot be
 * bound by `register()` from react-hook-form, and is the wrong affordance for
 * the import column-mapping grid. So a native `<select>` stays legal — but a
 * native select that opted out of the design system must still clear the two
 * floors the primitive would have given it:
 *
 *   • 44px tap target (WCAG 2.5.8 / Apple HIG),
 *   • 16px font on coarse pointers — that one is handled globally by the
 *     unlayered rule in globals.css, asserted at the bottom.
 *
 * The audit found the floor was applied unevenly inside a SINGLE screen (the
 * import mapping selects were `h-11`, the sheet/header-row selects well under
 * it), which is exactly the drift a lint-shaped test prevents.
 *
 * This is a RATCHET with a named exemption list — not a blanket allow.
 */
const REPO = process.cwd()

/**
 * Utilities that guarantee ≥44px of height. `h-10` (40px) deliberately is not
 * one. The lookbehind (rather than an `^|\s` anchor) is what makes this work
 * inside a `cn('h-11 w-full …')` argument, where the utility is the first
 * character after the quote.
 */
const TAP_OK =
  /(?<![\w-])(?:h|min-h)-(?:11|12|14|16|20|24|\[var\(--tap\)\]|\[(?:4[4-9]|[5-9]\d|\d{3,})px\])(?![\w-])/

/**
 * Native selects that are allowed to be shorter than 44px, with the reason.
 * Adding an entry needs a reason a reviewer would accept — "it looked big
 * enough" is not one.
 */
const EXEMPT: Record<string, string> = {
  // A translucent chip overlaid on a portfolio photo inside a dnd-kit
  // draggable card. Growing it to 44px would cover the photo it labels; the
  // card itself is the large target and the chip spans its full width.
  'src/app/master/portfolio/page.tsx':
    'overlay chip on a draggable photo card — full-width, cannot grow vertically',
}

/**
 * Known-short selects that are NOT accepted — they belong to the calendar
 * bottom-sheet workstream being reshaped in parallel and must not be edited
 * from two places at once. Listed separately from EXEMPT so the debt stays
 * visible: when those sheets land, delete the entry rather than move it up.
 */
const PENDING: Record<string, string> = {
  'src/components/master/calendar/WalkInBookingSheet.tsx':
    'concurrent bottom-sheet workstream owns this file',
  'src/components/master/calendar/QuickAddBookingSheet.tsx':
    'concurrent bottom-sheet workstream owns this file',
}

/** Every `<select …>` opening tag in src, with its file and its class string. */
function nativeSelects() {
  const files = execSync(`grep -rl "<select" ${join(REPO, 'src')}`, { encoding: 'utf8' })
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((f) => f.replace(REPO + '/', ''))
    .filter((f) => !f.endsWith('.css') && !f.includes('__tests__'))

  const found: { file: string; className: string }[] = []
  for (const file of files) {
    const src = readFileSync(join(REPO, file), 'utf8')
    // `<select` followed by whitespace = a real opening tag with attributes.
    // Prose mentions in comments write `<select>` / `<select>s` with no space,
    // and those are not call sites — three of them were false positives.
    const rx = /<select(?=\s)/g
    let m: RegExpExecArray | null
    while ((m = rx.exec(src)) !== null) {
      // Walk to this tag's own closing '>' (skipping quoted values and {…}).
      let i = m.index + m[0].length
      let quote: string | null = null
      let depth = 0
      while (i < src.length) {
        const c = src[i]
        if (quote) {
          if (c === '\\') { i += 2; continue }
          if (c === quote) quote = null
        } else if (c === '"' || c === "'" || c === '`') quote = c
        else if (c === '{') depth++
        else if (c === '}') depth--
        else if (c === '>' && depth <= 0) break
        i++
      }
      found.push({ file, className: src.slice(m.index, i) })
    }
  }
  return found
}

describe('native <select> — the floors ui/select would have supplied', () => {
  const selects = nativeSelects()

  it('finds the native selects (guard against a broken scanner)', () => {
    expect(selects.length).toBeGreaterThan(5)
  })

  it('every non-exempt native select declares a ≥44px height utility', () => {
    const offenders = selects
      .filter((s) => !EXEMPT[s.file] && !PENDING[s.file])
      .filter((s) => !TAP_OK.test(s.className))
      .map((s) => s.file)
    expect([...new Set(offenders)]).toEqual([])
  })

  it('the exemption list has no stale entries', () => {
    const files = new Set(selects.map((s) => s.file))
    for (const f of [...Object.keys(EXEMPT), ...Object.keys(PENDING)]) {
      expect(files.has(f)).toBe(true)
    }
  })

  it('globals.css floors native select font-size at 16px on coarse pointers', () => {
    const css = readFileSync(join(REPO, 'src/app/globals.css'), 'utf8')
    const block = css.slice(
      css.indexOf('@media (pointer: coarse)'),
      css.indexOf('@custom-variant')
    )
    expect(block).toMatch(/\bselect\b/)
    expect(block).toContain('font-size: 16px')
  })
})
