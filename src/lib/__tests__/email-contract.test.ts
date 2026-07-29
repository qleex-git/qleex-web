// ─── Repo contract: ONE email validator, and it normalises ───────────────────
//
// The 2026-07-27 «кнопка не загорается» bug existed because four surfaces each
// hand-rolled their own email check (two strict regexes, two `\S+@\S+` on a
// `.trim()`ed value). Fixing one left the other three broken, and none of them
// stripped a NBSP or a zero-width char.
//
// This is a source-scan guard, not a unit test: it fails the build when a new
// surface re-declares an email regex or ships a `type="email"` field that
// doesn't route through `@/lib/email`. Behaviour of the validator itself lives
// in email.test.ts; the surface-level regression lives in
// features/auth/__tests__/MasterAuthPage.email.test.tsx.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const SRC = join(process.cwd(), 'src')
const OWNER = 'src/lib/email.ts'

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      if (name === 'node_modules' || name === '__snapshots__') continue
      walk(full, out)
    } else if (/\.tsx?$/.test(name)) {
      out.push(full)
    }
  }
  return out
}

const FILES = walk(SRC).map((f) => ({ path: relative(process.cwd(), f), body: readFileSync(f, 'utf8') }))
const PROD_FILES = FILES.filter((f) => !f.path.includes('__tests__') && !f.path.endsWith('.test.ts') && !f.path.endsWith('.test.tsx'))

/**
 * Surfaces that render an email field but legitimately do not import
 * `@/lib/email` — the client AuthSheet steps are controlled by react-hook-form
 * and validate through the `emailSchema` in `useAuthFlow`, which normalises via
 * the shared helper. Any NEW entry here needs the same kind of justification.
 */
const INDIRECT_VIA_USE_AUTH_FLOW = [
  'src/components/auth/steps/AuthIdentifierStep.tsx',
  'src/components/auth/steps/AuthMagicLinkStep.tsx',
]

describe('email validation is centralised', () => {
  it('no file outside lib/email.ts declares an email-shaped regex', () => {
    const EMAIL_REGEX_SHAPES = [/\[\^\\s@\]\+@/, /\\S\+@\\S\+/]
    const offenders = PROD_FILES.filter(
      (f) => f.path !== OWNER && EMAIL_REGEX_SHAPES.some((re) => re.test(f.body)),
    ).map((f) => f.path)
    expect(offenders, 'import { isValidEmail } from "@/lib/email" instead').toEqual([])
  })

  it('every surface with an email field routes through @/lib/email', () => {
    const offenders = PROD_FILES.filter(
      (f) =>
        f.body.includes('type="email"') &&
        !f.body.includes("from '@/lib/email'") &&
        !INDIRECT_VIA_USE_AUTH_FLOW.includes(f.path),
    ).map((f) => f.path)
    expect(offenders, 'normalise the value on input — see lib/email').toEqual([])
  })

  it('the react-hook-form auth schema normalises before validating', () => {
    const flow = FILES.find((f) => f.path === 'src/hooks/useAuthFlow.ts')!.body
    expect(flow).toContain('.transform(normalizeEmail)')
    expect(flow).toContain('.refine(isValidEmail')
  })

  it('no email field is submitted on a raw .trim() alone', () => {
    // `.trim()` was the old half-fix: it survives a trailing space but not an
    // NBSP, a zero-width char, or a `mailto:` prefix.
    const offenders = PROD_FILES.filter((f) => /(email|Email)\.trim\(\)/.test(f.body)).map((f) => f.path)
    expect(offenders, 'use normalizeEmail() from @/lib/email').toEqual([])
  })
})
