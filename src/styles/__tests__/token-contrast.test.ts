import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * WCAG contrast on the DESIGNED token pairs, asserted in BOTH themes.
 *
 * The 2026-07-20 colour audit's #1 recommendation was exactly this test, and
 * every defect it found was the same shape: a background token and its ink
 * token were tuned independently, so the pair was fine in one theme and broken
 * in the other. Concretely:
 *
 *   - `bg-primary` follows the FROZEN brand violet while `text-primary-foreground`
 *     flipped to near-black in dark → 2.9:1 on every primary CTA.
 *   - `bg-accent` is frozen brand gold while `--accent-foreground` flipped → 2.1:1.
 *   - the `state-*` tokens lighten in dark (#F87171 / #34D399 / amber-400), so
 *     the solid fills that carry white text dropped to 2.1–2.3:1.
 *
 * None of those are visible in a per-token review — only the PAIR is wrong. So
 * the pairs are enumerated here and both themes are checked; a token may be
 * retuned freely as long as its partner keeps up.
 */

const CSS = readFileSync(resolve(__dirname, '../../app/globals.css'), 'utf-8')

/** Custom properties declared directly inside the given top-level block. */
function declarationsIn(selector: string): Map<string, string> {
  const lines = CSS.split('\n')
  const start = lines.findIndex((l) => l.trim().startsWith(selector))
  if (start < 0) throw new Error(`block not found: ${selector}`)
  const out = new Map<string, string>()
  let depth = 0
  let opened = false
  for (let i = start; i < lines.length; i++) {
    const line = lines[i] ?? ''
    for (const ch of line) {
      if (ch === '{') { depth++; opened = true } else if (ch === '}') depth--
    }
    const m = /^\s*(--[\w-]+)\s*:\s*([^;]+);/.exec(line)
    if (m?.[1] && m[2] && depth >= 1) out.set(m[1], m[2].trim()) // last wins, as CSS does
    if (opened && depth === 0) break
  }
  return out
}

const ROOT = declarationsIn(':root')
const DARK = declarationsIn('.dark')

/** Resolve a token through `var()` chains. Dark inherits whatever it doesn't override. */
function resolveToken(name: string, theme: 'light' | 'dark', seen = new Set<string>()): string {
  if (seen.has(name)) throw new Error(`circular token reference at ${name}`)
  seen.add(name)
  const raw = (theme === 'dark' ? DARK.get(name) : undefined) ?? ROOT.get(name)
  if (raw === undefined) throw new Error(`token not declared: ${name}`)
  const v = raw.trim()
  const varRef = /^var\(\s*(--[\w-]+)\s*\)$/.exec(v)
  return varRef?.[1] ? resolveToken(varRef[1], theme, seen) : v
}

/** Linear-light sRGB channels — the space WCAG relative luminance is defined in. */
type Linear = [number, number, number]

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function parseHex(v: string): Linear | null {
  const m = /^#([0-9a-f]{6})$/i.exec(v.trim())
  if (!m?.[1]) return null
  const n = parseInt(m[1], 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map(srgbToLinear) as Linear
}

/** oklch(L C H) → linear sRGB (Ottosson's matrices). Out-of-gamut channels clamp. */
function parseOklch(v: string): Linear | null {
  const m = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/.exec(v.trim())
  if (!m) return null
  const L = Number(m[1])
  const C = Number(m[2])
  const h = (Number(m[3]) * Math.PI) / 180
  const a = C * Math.cos(h)
  const b = C * Math.sin(h)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s,
  ].map((c) => Math.min(1, Math.max(0, c))) as Linear
}

function toLinear(v: string): Linear {
  const parsed = parseHex(v) ?? parseOklch(v)
  if (!parsed) throw new Error(`unsupported colour syntax (add a parser): ${v}`)
  return parsed
}

function luminance(v: string): number {
  const [r, g, b] = toLinear(v)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(fg: string, bg: string): number {
  const a = luminance(fg)
  const b = luminance(bg)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/** `#FFFFFF` isn't a token — it's the literal white these solid fills carry. */
const WHITE = '#FFFFFF'

type Pair = { name: string; fg: string; bg: string; min: number; note?: string }

/**
 * min 4.5 = WCAG AA for normal text. The solid fills carry small bold labels
 * and count badges, which are also normal-size text, so they get 4.5 too.
 */
const PAIRS: Pair[] = [
  {
    name: 'primary CTA — ink on the brand violet fill',
    fg: '--primary-foreground',
    bg: '--q-primary',
    min: 4.5,
    note: 'bg-primary resolves to --q-primary (frozen), NOT the shadcn --primary',
  },
  {
    name: 'gold accent fill — ink on brand gold',
    fg: '--q-on-accent',
    bg: '--q-accent',
    min: 4.5,
    note: 'white here is 1.9:1 — the reason --q-on-accent exists',
  },
  { name: 'solid destructive fill + white', fg: WHITE, bg: '--q-state-error-solid', min: 4.5 },
  { name: 'solid success fill + white', fg: WHITE, bg: '--q-state-success-solid', min: 4.5 },
  { name: 'solid warning fill + white', fg: WHITE, bg: '--q-state-warning-solid', min: 4.5 },
  { name: 'state error text on a card', fg: '--q-state-error', bg: '--q-surface-card', min: 4.5 },
  { name: 'state success text on a card', fg: '--q-state-success', bg: '--q-surface-card', min: 4.5 },
  { name: 'state warning text on a card', fg: '--q-state-warning', bg: '--q-surface-card', min: 4.5 },
  { name: 'state info text on a card', fg: '--q-state-info', bg: '--q-surface-card', min: 4.5 },
  { name: 'body ink on the page surface', fg: '--q-foreground', bg: '--q-surface-base', min: 4.5 },
  { name: 'muted text on the page surface', fg: '--q-text-muted', bg: '--q-surface-base', min: 4.5 },
  { name: 'gold text on the gold surface', fg: '--q-text-gold', bg: '--q-surface-gold', min: 4.5 },
  {
    // NOT 4.5 and not the 3:1 non-text minimum — an unfilled star is a decorative
    // shape sitting next to filled ones, and the industry convention (Google,
    // Apple) is a light grey well under 3:1. This floor exists to catch the
    // failure that actually happened: a token substitution put the empty star at
    // 1.15:1 against the dark card, erasing the "3 of 5" affordance entirely.
    name: 'unfilled star stays visible on a card',
    fg: '--q-star-empty',
    bg: '--q-surface-card',
    min: 1.5,
    note: 'floor against disappearance, not an AA claim',
  },
]

describe('Token contrast — designed pairs, both themes', () => {
  for (const theme of ['light', 'dark'] as const) {
    describe(theme, () => {
      for (const p of PAIRS) {
        it(`${p.name} clears ${p.min}:1`, () => {
          const fg = p.fg === WHITE ? WHITE : resolveToken(p.fg, theme)
          const bg = p.bg === WHITE ? WHITE : resolveToken(p.bg, theme)
          const ratio = contrast(fg, bg)
          expect(
            ratio,
            `${p.name} [${theme}] — ${p.fg} (${fg}) on ${p.bg} (${bg}) = ${ratio.toFixed(2)}:1` +
              (p.note ? `\n  note: ${p.note}` : '')
          ).toBeGreaterThanOrEqual(p.min)
        })
      }
    })
  }

  it('the colour parsers actually parsed (guards against a silently-passing stub)', () => {
    // A parser that returned a constant would make every pair 1:1 and fail, but a
    // parser that threw would be caught per-test; assert two knowns directly.
    expect(contrast('#FFFFFF', '#000000')).toBeCloseTo(21, 1)
    expect(luminance('oklch(1 0 0)')).toBeCloseTo(1, 2)
  })
})
