#!/usr/bin/env node
/**
 * Design-token guardrail (Phase 2, ADR: design-system-to-top-tier).
 *
 * Three rules, two enforcement tiers:
 *
 *   1. no-arbitrary-text-size  (HARD, zero-tolerance)
 *      `text-[Npx]` is banned outright. The Phase-2 codemod snapped every
 *      arbitrary size onto the canonical `--text-*` ramp in globals.css, so
 *      the repo is at zero — any reintroduction fails CI. Use text-2xs…text-5xl.
 *
 *   2. no-raw-token-reads      (RATCHET)
 *      Components must consume SEMANTIC tokens (`--q-*` / Tailwind utilities),
 *      never the raw foundation layer (`var(--raw-*)`). 224 legacy inline-style
 *      reads exist; they're frozen in the baseline. You may only REMOVE them —
 *      any file exceeding its baseline count, or any new file, fails.
 *
 *   3. no-hardcoded-hex        (RATCHET)
 *      Literal `#rrggbb` in TS/TSX bypasses the token system. Legacy debt is
 *      frozen; new hex fails.
 *
 * Run `node scripts/check-design-tokens.mjs --update-baseline` after an
 * intentional cleanup to ratchet the frozen counts DOWN (never up).
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = join(__dirname, '..');
const SRC = join(REPO, 'src');
const BASELINE_PATH = join(__dirname, 'design-tokens-baseline.json');
const UPDATE = process.argv.includes('--update-baseline');

const RX = {
  // Case-insensitive + fractional + px/rem/em (CSS units are case-insensitive;
  // Tailwind accepts `text-[13.5px]`, `text-[0.8rem]`, `text-[1em]`).
  // Zero-tolerance: the ramp covers every size, so there is never a reason to
  // hand-write an absolute font-size in any unit.
  textPx: /text-\[[\d.]+(px|rem|em)\]/gi,
  rawVar: /var\(\s*--raw-[a-z0-9-]+/gi,
  // 6- OR 8-digit (#RRGGBBAA) literals.
  hex: /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6})\b/g,
};

/**
 * Files whose hex is structurally un-tokenizable, so freezing a count for them
 * is meaningless — the number would only ever move when the file is edited for
 * unrelated reasons, and it can never reach zero.
 *
 *   - `<meta name="theme-color">` is painted by the browser before any
 *     stylesheet resolves, so a `var()` there is inert. layout ships the static
 *     light default; ThemeColorSync swaps it on theme change. Both need the
 *     literal, and both must stay in sync with --q-surface-base / the dark
 *     background token.
 *   - global-error renders its own <html>, outside the theme provider — no
 *     stylesheet and no `.dark` class reach it, so it hand-rolls a
 *     prefers-color-scheme <style> block out of literals.
 *
 * Mirrors EXCEPTION_FILES in src/styles/__tests__/token-enforcement.test.ts;
 * keep the two lists in step.
 */
const HEX_EXEMPT = new Set([
  'src/app/layout.tsx',
  'src/components/shared/ThemeColorSync.tsx',
  'src/app/global-error.tsx',
]);

function listFiles() {
  return execSync(
    `find "${SRC}" -type f \\( -name '*.ts' -o -name '*.tsx' \\) -not -path '*/node_modules/*'`
  )
    .toString()
    .trim()
    .split('\n')
    .filter(Boolean)
    .sort(); // deterministic across machines (find order is FS-dependent)
}

function sortKeys(obj) {
  // Code-point order (locale-INDEPENDENT) to match listFiles().sort(); using
  // localeCompare here would reintroduce the cross-machine nondeterminism this
  // is meant to remove.
  return Object.fromEntries(
    Object.entries(obj).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  );
}

function total(map) {
  return Object.values(map).reduce((a, b) => a + b, 0);
}

function countAll() {
  const counts = { textPx: {}, rawVar: {}, hex: {} };
  for (const abs of listFiles()) {
    const rel = relative(REPO, abs);
    const src = readFileSync(abs, 'utf8');
    for (const rule of Object.keys(RX)) {
      if (rule === 'hex' && HEX_EXEMPT.has(rel)) continue;
      const m = src.match(RX[rule]);
      if (m && m.length) counts[rule][rel] = m.length;
    }
  }
  return counts;
}

const counts = countAll();

if (UPDATE) {
  // A ratchet may only turn one way. Naively snapshotting the working tree
  // freezes whatever debt happens to be sitting in it — including violations
  // introduced by work unrelated to the cleanup being ratcheted, which then
  // reads as "pre-existing" forever and is never paid down. So: adopt every
  // per-file DECREASE, refuse every per-file INCREASE, and refuse to enroll a
  // file that wasn't already in the baseline. Real new debt therefore has to
  // be removed (or consciously added to this file by hand), never absorbed.
  const prev = existsSync(BASELINE_PATH)
    ? JSON.parse(readFileSync(BASELINE_PATH, 'utf8'))
    : { textPx: {}, rawVar: {}, hex: {} };
  const next = { textPx: {}, rawVar: {}, hex: {} };
  const refused = [];
  for (const rule of ['textPx', 'rawVar', 'hex']) {
    const frozen = prev[rule] ?? {};
    for (const [file, was] of Object.entries(frozen)) {
      const now = counts[rule][file];
      if (now === undefined) continue; // fully cleaned — drop the entry
      if (now > was) {
        next[rule][file] = was;
        refused.push(`  ${rule} ${file}: ${was} → ${now} (kept ${was})`);
      } else {
        next[rule][file] = now;
      }
    }
    for (const [file, now] of Object.entries(counts[rule])) {
      if (!(file in frozen)) refused.push(`  ${rule} ${file}: new file with ${now} (not enrolled)`);
    }
  }
  const sorted = {
    textPx: sortKeys(next.textPx),
    rawVar: sortKeys(next.rawVar),
    hex: sortKeys(next.hex),
  };
  writeFileSync(BASELINE_PATH, JSON.stringify(sorted, null, 2) + '\n');
  console.log('✓ baseline updated:', BASELINE_PATH);
  if (refused.length) {
    console.log(
      '\n! refused to ratchet UP — these violations stay unfrozen and will\n' +
        '  fail the guard until they are removed:\n' +
        refused.join('\n')
    );
  }
  process.exit(0);
}

const baseline = existsSync(BASELINE_PATH)
  ? JSON.parse(readFileSync(BASELINE_PATH, 'utf8'))
  : { textPx: {}, rawVar: {}, hex: {} };

const errors = [];

// Rule 1 — zero tolerance, per-file.
for (const [file, n] of Object.entries(counts.textPx)) {
  errors.push(`  ${file}: ${n}× arbitrary text-[Npx] — use the --text-* ramp (text-2xs…text-5xl)`);
}

// Rules 2 & 3 — ratchet on the per-rule TOTAL, not per-file. Total-based so a
// pure file rename/move (which shifts a frozen count to a "new" path) doesn't
// false-fail CI; net debt is what must never grow. Per-file deltas are listed
// only to point at where a real increase came from.
for (const rule of ['rawVar', 'hex']) {
  const label =
    rule === 'rawVar'
      ? 'var(--raw-*) read — use a semantic --q-* token'
      : 'hardcoded #hex — use a token';
  const baseTotal = total(baseline[rule] ?? {});
  const nowTotal = total(counts[rule]);
  if (nowTotal > baseTotal) {
    const risen = Object.entries(counts[rule])
      .filter(([f, n]) => n > (baseline[rule]?.[f] ?? 0))
      .map(([f, n]) => `      ${f}: ${n} (baseline ${baseline[rule]?.[f] ?? 0})`);
    errors.push(
      `  ${rule} debt grew ${baseTotal} → ${nowTotal} (+${nowTotal - baseTotal}) — ${label}\n` +
        risen.join('\n')
    );
  }
}

if (errors.length) {
  console.error('\n✗ Design-token guardrail failed:\n');
  console.error(errors.join('\n'));
  console.error(
    '\nFix the offending lines, or (after an intentional cleanup that REMOVES\n' +
      'violations) run: node scripts/check-design-tokens.mjs --update-baseline\n'
  );
  process.exit(1);
}

const totalRaw = Object.values(counts.rawVar).reduce((a, b) => a + b, 0);
const totalHex = Object.values(counts.hex).reduce((a, b) => a + b, 0);
console.log(
  `✓ design tokens ok — 0 arbitrary text sizes; raw-token debt ${totalRaw}, hex debt ${totalHex} (frozen, ratcheting down)`
);
