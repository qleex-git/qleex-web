import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve, join, relative } from 'node:path'

const SRC_ROOT = resolve(__dirname, '../..')

/** Foundation hex values that MUST be replaced with semantic tokens */
const BANNED_HEX = [
  '#7C3AED', '#D4AF37', '#1A1625',
  '#F5F0FF', '#FBF7EE', '#FAFAF8', '#F5F3FA',
  '#F0ECF5', '#E8DEFF', '#C4B5FD', '#EDE4CF',
  '#4B3A6E', '#6B5F85', '#8B7FA8', '#B0A4C8', '#B8960C',
  '#059669', '#DC2626',
]

/** Patterns that are banned in .tsx source files */
const BANNED_PATTERNS = [
  // Inline hex in Tailwind arbitrary values
  ...BANNED_HEX.map(hex => ({
    pattern: new RegExp(hex.replace('#', '#'), 'gi'),
    label: `inline hex ${hex}`,
  })),
  // Inline Lora fontFamily
  {
    pattern: /fontFamily:\s*["'].*Lora/gi,
    label: 'inline fontFamily Lora',
  },
]

/** Files/directories to skip */
const SKIP_DIRS = ['__tests__', '__snapshots__', 'test', 'node_modules', '.next', 'e2e', 'concepts']
const SKIP_FILES = ['tokens.test.ts', 'token-enforcement.test.ts', 'TOKENS.md']

/**
 * Files with documented exceptions.
 *
 * Intentionally a SUPERSET of HEX_EXEMPT in scripts/check-design-tokens.mjs —
 * do not "sync" the two. This list is binary (an unlisted file with raw hex
 * fails the suite), so it must cover every tolerated file, migratable or not.
 * That script counts ratcheting debt instead, so it lists only the files that
 * physically cannot resolve a `var()`. See its HEX_EXEMPT comment.
 */
const EXCEPTION_FILES = new Set([
  // globals.css defines the foundation tokens themselves
  'src/app/globals.css',
  // motion.css references raw tokens via var()
  'src/styles/motion.css',
  // Constants with gradient strings (will migrate to var() later)
  'src/features/home/constants.ts',
  // Concept pages use inline styles intentionally (design exploration) — skipped via SKIP_DIRS
  // global-error uses inline styles for standalone error page (no CSS available)
  'src/app/global-error.tsx',
  // middleware unknown-host reject body uses inline styles for the branded 404
  // page (edge runtime has no CSS access — visually mirrors not-found.tsx;
  // keep in sync when brand tokens change). See setSecurityHeaders 'unknown'
  // arm comment for the CSP relaxation rationale.
  'src/middleware.ts',
  // MasterSidebar keeps the brand violet→gold wordmark gradient as literals.
  // (MasterAuthPage was removed from this list on 2026-07-20 — it no longer
  // holds any raw hex; it moved from a bespoke always-dark portal onto the
  // token layer, so it follows the theme like the other three login screens.)
  'src/components/master/MasterSidebar.tsx',
  // Profile stats uses inline hex for chart colors
  'src/app/profile/stats/page.tsx',
  // ShareAssetsCard paints the master story image on a <canvas> and styledQr
  // builds an SVG QR — both need literal hex (canvas pixels / SVG gradient
  // stops can't reference CSS custom properties). Same category as chart colors.
  'src/components/master/ShareAssetsCard.tsx',
  'src/lib/qr/styledQr.ts',
  // MapView paints the service-radius circle via a maplibre Layer `paint` spec,
  // which takes a literal colour string — maplibre cannot resolve CSS custom
  // properties. Same category as the canvas/QR literal-hex exceptions above.
  'src/components/shared/MapView.tsx',
  // <meta name="theme-color"> takes a literal colour — the browser paints the
  // OS chrome before any stylesheet resolves, so a var() there is inert. layout
  // ships the static light default and ThemeColorSync swaps it on theme change;
  // both must name the hex. Keep the pair in sync with --q-surface-base / the
  // dark background token in globals.css.
  'src/app/layout.tsx',
  'src/components/shared/ThemeColorSync.tsx',
])

function collectTsxFiles(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (SKIP_DIRS.includes(entry)) continue
    if (SKIP_FILES.includes(entry)) continue
    const stat = statSync(full)
    if (stat.isDirectory()) {
      files.push(...collectTsxFiles(full))
    } else if (entry.endsWith('.tsx') || entry.endsWith('.ts')) {
      // Skip test files
      if (entry.includes('.test.') || entry.includes('.spec.')) continue
      files.push(full)
    }
  }
  return files
}

interface Violation {
  file: string
  line: number
  pattern: string
  text: string
}

function findViolations(files: string[]): Violation[] {
  const violations: Violation[] = []

  for (const file of files) {
    const rel = relative(SRC_ROOT, file).replace(/\\/g, '/')
    if (EXCEPTION_FILES.has(`src/${rel}`)) continue

    const content = readFileSync(file, 'utf-8')
    const lines = content.split('\n')

    for (const { pattern, label } of BANNED_PATTERNS) {
      for (let i = 0; i < lines.length; i++) {
        // Reset regex lastIndex for global patterns
        pattern.lastIndex = 0
        // Wave 11 — `noUncheckedIndexedAccess`: lines[i] is now `string |
        // undefined` because array access is no longer assumed in-bounds.
        // We iterate by i < lines.length so we know it's defined; safe to
        // assert via `!`. `lines` is the split of a freshly-loaded file,
        // can be empty but never returns a hole.
        const line = lines[i]!
        if (pattern.test(line)) {
          violations.push({
            file: `src/${rel}`,
            line: i + 1,
            pattern: label,
            text: line.trim().slice(0, 100),
          })
        }
      }
    }
  }

  return violations
}

describe('Token Enforcement — inline hex migration', () => {
  const files = collectTsxFiles(SRC_ROOT)
  const violations = findViolations(files)

  // Group by file for reporting
  const byFile = new Map<string, Violation[]>()
  for (const v of violations) {
    const arr = byFile.get(v.file) ?? []
    arr.push(v)
    byFile.set(v.file, arr)
  }

  it(`should have 0 inline hex/fontFamily violations (found ${violations.length})`, () => {
    if (violations.length > 0) {
      const report = Array.from(byFile.entries())
        .sort((a, b) => b[1].length - a[1].length)
        .map(([file, vs]) =>
          `\n  ${file} (${vs.length}):\n${vs.map(v => `    L${v.line}: ${v.pattern} — ${v.text}`).join('\n')}`
        )
        .join('')

      expect.fail(
        `${violations.length} token violations remaining:\n${report}\n\n` +
        `Migration scorecard: ${byFile.size} files with violations`
      )
    }
  })
})
