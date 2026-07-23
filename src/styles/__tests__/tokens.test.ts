import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const GLOBALS_CSS_PATH = resolve(__dirname, '../../app/globals.css')

function readGlobals(): string {
  return readFileSync(GLOBALS_CSS_PATH, 'utf-8')
}

type Decl = { key: string; value: string; line: number }

/**
 * Extract every custom-property declaration inside the top-level block opened by
 * `selector`, tracking brace depth so nested at-rules don't leak in and the
 * block's own closing brace ends the scan. Duplicates are PRESERVED (they are
 * the thing under test).
 */
function declarationsIn(css: string, selector: string): Decl[] {
  const lines = css.split('\n')
  const start = lines.findIndex((l) => l.trim().startsWith(selector))
  if (start < 0) throw new Error(`block not found: ${selector}`)

  const out: Decl[] = []
  let depth = 0
  let opened = false
  for (let i = start; i < lines.length; i++) {
    const line = lines[i] ?? ''
    for (const ch of line) {
      if (ch === '{') {
        depth++
        opened = true
      } else if (ch === '}') depth--
    }
    const m = /^\s*(--[\w-]+)\s*:\s*([^;]+);/.exec(line)
    const key = m?.[1]
    const value = m?.[2]
    if (key && value && depth >= 1) out.push({ key, value: value.trim(), line: i + 1 })
    if (opened && depth === 0) break
  }
  return out
}

function toMap(decls: Decl[]): Record<string, string> {
  // Last declaration wins, matching the CSS cascade.
  const map: Record<string, string> = {}
  for (const d of decls) map[d.key] = d.value
  return map
}

/** Follow a `var(--x)` chain to its literal value. Returns null if undefined. */
function resolveVar(value: string, map: Record<string, string>): string | null {
  let v = value
  for (let i = 0; i < 20; i++) {
    const m = /^var\((--[\w-]+)\)$/.exec(v)
    const ref = m?.[1]
    if (!ref) return v
    const next = map[ref]
    if (next === undefined) return null
    v = next
  }
  return v
}

describe('Design Token Integrity', () => {
  const css = readGlobals()

  describe('Foundation tokens (--raw-*)', () => {
    const expectedRaw = [
      '--raw-violet',
      '--raw-violet-rgb',
      '--raw-gold',
      '--raw-gold-rgb',
      '--raw-dark',
      '--raw-dark-rgb',
      '--raw-white',
      '--raw-warm-white',
      '--raw-violet-light',
      '--raw-violet-border',
      '--raw-violet-focus',
      '--raw-violet-muted',
      '--raw-gold-light',
      '--raw-gold-border',
      '--raw-gold-text',
      '--raw-text-deep',
      '--raw-text-secondary',
      '--raw-text-muted',
      '--raw-text-placeholder',
      '--raw-footer-surface',
      '--raw-success',
      '--raw-error',
    ]

    it.each(expectedRaw)('declares %s', (token) => {
      expect(css).toContain(`${token}:`)
    })
  })

  describe('Semantic tokens (--q-*)', () => {
    const expectedSemantic = [
      '--q-primary',
      '--q-accent',
      '--q-foreground',
      '--q-surface-base',
      '--q-surface-card',
      '--q-surface-tinted',
      '--q-surface-gold',
      '--q-surface-footer',
      '--q-border-rest',
      '--q-border-interactive',
      '--q-border-focus',
      '--q-border-gold',
      '--q-text-deep',
      '--q-text-secondary',
      '--q-text-muted',
      '--q-text-placeholder',
      '--q-text-gold',
      '--q-state-success',
      '--q-state-error',
    ]

    it.each(expectedSemantic)('declares %s', (token) => {
      expect(css).toContain(`${token}:`)
    })

    const rootDecl = toMap(declarationsIn(css, ':root {'))
    const darkDecl = toMap(declarationsIn(css, '.dark {'))

    it.each(expectedSemantic)('%s is declared in :root', (token) => {
      // Scoped to :root on purpose. Matching the whole file would let a .dark
      // override that hardcodes a colour pass on the strength of the correct
      // :root declaration — which is exactly how 21 raw hex literals lived in
      // .dark undetected until the 2026-07-21 audit.
      expect(rootDecl[token], `${token} must be declared in :root`).toBeDefined()
    })

    // Blanket, NOT an enumerated list — deliberately mirroring the .dark rule
    // below. The list above is an anti-vacuity floor (these specific tokens
    // must exist); it must never be the thing that decides WHICH tokens get
    // checked. That asymmetry is exactly how `--q-star-empty: #CBC3DA` lived
    // in :root undetected: the token was added in the 2026-07-20 colour audit,
    // was never appended to the enumeration, and so was never checked at all —
    // while its .dark half was caught and correctly written as a var().
    // A ~20-token enumeration against a ramp of 30+ is not a gate.
    //
    // NB the floor message deliberately carries NO exact count. It used to
    // ("~30" here, "~23" below) and both numbers rotted the moment the ramp
    // grew — twice in 2026-07 alone, most recently when the alpha-token pass
    // added --q-primary-glow-rgb / --q-scrim-rgb to both blocks. A hand-kept
    // number in an assertion message is documentation that nothing verifies,
    // so it is guaranteed to end up lying. The threshold IS the contract;
    // it only has to be low enough to survive legitimate pruning and high
    // enough to catch a gutted block.
    it('no --q-* in :root hardcodes a colour', () => {
      const declared = Object.entries(rootDecl).filter(([token]) => token.startsWith('--q-'))
      expect(declared.length, 'anti-vacuity: :root declares far more --q-* than this floor').toBeGreaterThan(25)

      const offenders = declared
        .filter(([, value]) => !value.startsWith('var('))
        .map(([token, value]) => `${token}: ${value}`)

      expect(
        offenders,
        `:root must reference the foundation ramp (--raw-*), not inline colours:\n  ${offenders.join('\n  ')}`,
      ).toEqual([])
    })

    it('every foundation token :root points at is actually declared', () => {
      const refs = Object.entries(rootDecl)
        .filter(([token]) => token.startsWith('--q-'))
        .map(([, value]) => /^var\((--[\w-]+)\)/.exec(value)?.[1])
        .filter((name): name is string => Boolean(name))

      expect(refs.length).toBeGreaterThan(25)
      for (const name of refs) {
        expect(rootDecl[name], `${name} is referenced by :root but never declared`).toBeDefined()
      }
    })

    // The semantic layer must never carry a colour itself — in EITHER theme.
    // .dark is where this rots first: it is the block people hand-tune for
    // contrast, and a literal there silently detaches the dark palette from the
    // foundation. Every --q-* the dark theme overrides must point at a token.
    it('no --q-* in .dark hardcodes a colour', () => {
      const overridden = Object.entries(darkDecl).filter(([token]) => token.startsWith('--q-'))
      // No exact count on purpose — see the :root floor above.
      expect(overridden.length, 'anti-vacuity: .dark overrides far more --q-* than this floor').toBeGreaterThan(15)

      const offenders = overridden
        .filter(([, value]) => !value.startsWith('var('))
        .map(([token, value]) => `${token}: ${value}`)

      expect(
        offenders,
        `.dark must reference the foundation ramp (--raw-dark-*), not inline colours:\n  ${offenders.join('\n  ')}`,
      ).toEqual([])
    })

    it('every foundation token .dark points at is actually declared', () => {
      const refs = Object.entries(darkDecl)
        .filter(([token]) => token.startsWith('--q-'))
        .map(([, value]) => /^var\((--[\w-]+)\)/.exec(value)?.[1])
        .filter((name): name is string => Boolean(name))

      expect(refs.length).toBeGreaterThan(15)
      for (const name of refs) {
        expect(rootDecl[name], `${name} is referenced by .dark but never declared in :root`).toBeDefined()
      }
    })
  })

  describe('Tailwind @theme inline mappings', () => {
    const expectedThemeMappings = [
      '--color-surface-tinted',
      '--color-surface-gold',
      '--color-surface-base',
      '--color-surface-footer',
      '--color-border-rest',
      '--color-border-interactive',
      '--color-border-focus',
      '--color-border-gold',
      '--color-text-deep',
      '--color-text-secondary',
      '--color-text-muted',
      '--color-text-placeholder',
      '--color-text-gold',
      '--color-state-success',
      '--color-state-error',
      '--font-display',
    ]

    it.each(expectedThemeMappings)('maps %s in @theme inline', (token) => {
      expect(css).toContain(`${token}:`)
    })
  })

  describe('Gradient and shadow tokens', () => {
    it('declares --gradient-brand', () => {
      expect(css).toContain('--gradient-brand:')
    })

    it('--gradient-brand uses foundation token references, not raw hex', () => {
      const match = css.match(/--gradient-brand:\s*([^;]+);/)
      expect(match).toBeTruthy()
      expect(match![1]).toContain('var(--raw-violet)')
      expect(match![1]).toContain('var(--raw-gold)')
      expect(match![1]).not.toMatch(/#[0-9A-Fa-f]{6}/)
    })

    it('declares shadow tokens', () => {
      expect(css).toContain('--shadow-elevated:')
      expect(css).toContain('--shadow-lifted:')
      expect(css).toContain('--shadow-glow-violet:')
      expect(css).toContain('--shadow-glow-gold:')
    })
  })

  describe('Font token', () => {
    it('declares --font-display in @theme with Lora', () => {
      expect(css).toContain('--font-display:')
      expect(css).toMatch(/--font-display:.*Lora/)
    })
  })

  // ── Phase 2: single-source colour layer ─────────────────────────────────
  // globals.css used to carry `--color-primary` and `--color-accent` TWICE in
  // one `@theme inline` block. The later declaration silently won, so the
  // earlier one was dead code that read like the real mapping. These tests make
  // that class of bug impossible to reintroduce, and pin the two-layer contract
  // (Qleex `--q-*` vs the frozen shadcn compat layer) that the collapse landed on.

  const themeDecls = declarationsIn(css, '@theme inline')
  const rootDecls = declarationsIn(css, ':root {')
  const darkDecls = declarationsIn(css, '.dark {')
  const rootMap = toMap(rootDecls)
  const darkMap = { ...rootMap, ...toMap(darkDecls) }
  const themeMap = toMap(themeDecls)

  describe('No duplicate custom-property keys within a block', () => {
    const blocks: Array<[string, Decl[]]> = [
      ['@theme inline', themeDecls],
      [':root', rootDecls],
      ['.dark', darkDecls],
    ]

    it.each(blocks)('%s declares every custom property exactly once', (_name, decls) => {
      const seen = new Map<string, number[]>()
      for (const d of decls) seen.set(d.key, [...(seen.get(d.key) ?? []), d.line])
      const dupes = [...seen.entries()].filter(([, l]) => l.length > 1)
      // Fail with the offending key AND its line numbers — a bare count is useless.
      expect(dupes.map(([k, l]) => `${k} @ lines ${l.join(', ')}`)).toEqual([])
    })

    it('parsed real blocks (guards against a silently-empty selector match)', () => {
      expect(themeDecls.length).toBeGreaterThan(50)
      expect(rootDecls.length).toBeGreaterThan(80)
      expect(darkDecls.length).toBeGreaterThan(40)
    })
  })

  describe('@theme --color-* mappings resolve', () => {
    const colorDecls = themeDecls.filter((d) => d.key.startsWith('--color-'))
    const lookup = { ...themeMap, ...rootMap }

    it('has colour mappings to check', () => {
      expect(colorDecls.length).toBeGreaterThan(30)
    })

    it.each(colorDecls.map((d) => [d.key, d.value]))(
      '%s resolves to a defined variable',
      (_key, value) => {
        expect(resolveVar(value, lookup)).not.toBeNull()
      },
    )

    it('--color-primary / --color-accent map to the Qleex brand layer, not shadcn', () => {
      // If these ever point back at var(--primary) / var(--accent), dark-mode
      // bg-primary flips #7C3AED → #907BFF and accent stops being gold.
      expect(themeMap['--color-primary']).toBe('var(--q-primary)')
      expect(themeMap['--color-accent']).toBe('var(--q-accent)')
    })
  })

  describe('shadcn ↔ --q-* aliases stay in agreement', () => {
    // Aliased in BOTH themes — these pairs are colour-identical by construction.
    const aliasedBoth: Array<[string, string]> = [
      ['--muted-foreground', '--q-text-muted'],
      ['--destructive', '--q-state-error'],
      ['--ring', '--q-ring'],
      // Unified 2026-07-21. These were FROZEN (independent values) and that was
      // the bug: `border-border` — which the `*` reset makes the default
      // border-colour of every bordered element — painted cool-neutral
      // #E0E0E8, while `border-border-rest` (489 call sites) painted
      // warm-violet #F0ECF5. Two hue families, two strengths, adjacent on one
      // screen. The freeze exists for tokens whose VALUE must not flip because
      // a vendored primitive computes a contrast pair against it (--card,
      // --accent, --background). Nothing computes against a border: it is only
      // ever painted as a 1px edge, so there was nothing to protect.
      ['--border', '--q-border-rest'],
      ['--input', '--q-border-interactive'],
    ]

    it.each(aliasedBoth)('%s aliases %s in :root and .dark', (shadcnToken, qToken) => {
      expect(toMap(rootDecls)[shadcnToken]).toBe(`var(${qToken})`)
      expect(toMap(darkDecls)[shadcnToken]).toBe(`var(${qToken})`)
      expect(resolveVar(`var(${shadcnToken})`, rootMap)).toBe(resolveVar(`var(${qToken})`, rootMap))
      expect(resolveVar(`var(${shadcnToken})`, darkMap)).toBe(resolveVar(`var(${qToken})`, darkMap))
    })

    // Aliased in LIGHT only. `.dark` deliberately re-lightens --primary for
    // on-dark legibility of the vendored shadcn primitives; see globals.css.
    const aliasedLightOnly: Array<[string, string]> = [
      ['--primary', '--q-primary'],
      ['--secondary-foreground', '--q-primary'],
    ]

    it.each(aliasedLightOnly)('%s aliases %s in :root', (shadcnToken, qToken) => {
      expect(toMap(rootDecls)[shadcnToken]).toBe(`var(${qToken})`)
    })

    // ΔE=0 within the shadcn layer: these were byte-identical copies of
    // --foreground in both themes and are now one source.
    it.each(['--card-foreground', '--popover-foreground'])(
      '%s aliases --foreground in both themes',
      (token) => {
        expect(toMap(rootDecls)[token]).toBe('var(--foreground)')
        expect(toMap(darkDecls)[token]).toBe('var(--foreground)')
      },
    )
  })

  describe('shadcn compat layer stays frozen (no silent drift)', () => {
    // These carry independent values on purpose — they are NOT close enough to
    // any --q-* token to alias without a visual change. Aliasing them to --q-*
    // would be a redesign, so it must be a conscious edit that updates this list.
    const frozen = [
      '--background',
      '--foreground',
      '--card',
      '--popover',
      '--primary-foreground',
      '--secondary',
      '--muted',
      '--accent',
      '--accent-foreground',
      // '--border' / '--input' deliberately REMOVED from the freeze on
      // 2026-07-21 — they are now aliased to --q-border-rest /
      // --q-border-interactive and asserted in `aliasedBoth` above. See the
      // rationale there and the "MOVED OUT OF THE FREEZE" note in globals.css.
      // Do not re-add them here without also un-aliasing them in the CSS: this
      // list and the CSS must never contradict each other.
      '--chart-1',
      '--chart-2',
      '--chart-3',
      '--chart-4',
      '--chart-5',
      '--sidebar',
      '--sidebar-foreground',
      '--sidebar-primary',
      '--sidebar-primary-foreground',
      '--sidebar-accent',
      '--sidebar-accent-foreground',
      '--sidebar-border',
      '--sidebar-ring',
    ]

    it.each(frozen)('%s is declared independently in :root (never var(--q-*))', (token) => {
      const v = toMap(rootDecls)[token]
      expect(v).toBeDefined()
      expect(v).not.toMatch(/var\(--q-/)
    })

    // `if (v === undefined) return` used to make this vacuous for every frozen
    // token .dark does not override — a green test asserting nothing. Partition
    // instead: assert the overridden ones, and assert the *count* of overridden
    // ones so the suite notices if .dark stops overriding them altogether.
    const frozenOverriddenInDark = frozen.filter((t) => toMap(darkDecls)[t] !== undefined)

    it('the frozen shadcn layer is still overridden in .dark (anti-vacuity)', () => {
      expect(frozenOverriddenInDark.length).toBeGreaterThan(0)
    })

    it.each(frozenOverriddenInDark)('%s, overridden in .dark, is still not var(--q-*)', (token) => {
      const v = toMap(darkDecls)[token]
      expect(v).toBeDefined()
      expect(v).not.toMatch(/var\(--q-/)
    })

    // The divergences that make the freeze necessary. If someone "reconciles"
    // a pair, this table tells them exactly which surface they just moved.
    const knownDivergences: Array<[string, string]> = [
      ['--card', '--q-surface-card'],
      ['--popover', '--q-surface-card'],
      ['--background', '--q-surface-base'],
      ['--sidebar', '--q-surface-base'],
    ]

    it.each(knownDivergences)(
      '%s still differs from %s in dark (documented, do not force)',
      (shadcnToken, qToken) => {
        expect(resolveVar(`var(${shadcnToken})`, darkMap)).not.toBe(
          resolveVar(`var(${qToken})`, darkMap),
        )
      },
    )
  })
})
