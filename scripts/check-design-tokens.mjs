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
 *   5. no-hand-rolled-card    (RATCHET)
 *      A `rounded-* + border + bg-*` class soup is a card built by hand instead
 *      of with the `<Card>` primitive. 154 remain; frozen, ratcheting down.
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

/** Tailwind's built-in palette families — the ones that do NOT flip with the theme. */
const PALETTE =
  '(?:gray|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald' +
  '|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)';
/** A light-mode palette utility, e.g. `bg-amber-50`, `text-gray-700`, `border-red-200`. */
const LIGHT_ONLY_RX = new RegExp(
  `(?<!dark:)\\b(?:bg|text|border|ring|fill|stroke|divide|placeholder|decoration|outline|accent|caret)` +
    `-${PALETTE}-\\d{2,3}\\b`,
  'g'
);
/** Quoted strings and template literals — the granularity a className is written at. */
const CLASS_CHUNK_RX = /(['"`])((?:\\.|(?!\1)[^\\])*)\1/gs;

/**
 * Rule 4 — theme-blind palette class (RATCHET).
 *
 * A Tailwind palette utility is a fixed colour: it does not flip with the
 * theme. `bg-amber-50 text-amber-700` renders as a glaring near-white chip on
 * the dark surface, and `bg-gray-100 text-gray-700` becomes unreadable. The
 * semantic `state-*` / `--q-*` tokens flip on their own; a categorical hue
 * (audit category, client segment, chart series) may keep its palette family
 * but must then declare an explicit `dark:` counterpart.
 *
 * So the unit of violation is a class STRING that names a light palette
 * utility and no `dark:` variant at all. Counting raw matches instead would
 * flag every correctly-paired `bg-red-100 … dark:bg-red-500/15`.
 *
 * Known gap: the pair has to live in the SAME string. Splitting it across
 * arguments — `cn('bg-amber-50', cond && 'dark:bg-amber-900/20')` — reads as a
 * violation even though it is correct at runtime. No call site does that today.
 * If one appears, keep the pair in one string rather than widening this: the
 * check stays cheap and un-foolable precisely because it never tries to reason
 * across expression boundaries.
 *
 * The 2026-07-20 colour audit took this from 343 to 7; the remaining 7 are
 * deliberate (a permanently-dark auth surface, and categorical legend bars
 * that read on both grounds). Frozen here so the sweep cannot silently undo.
 */
function countLightOnly(src) {
  let n = 0;
  for (const m of src.matchAll(CLASS_CHUNK_RX)) {
    const body = m[2];
    if (/\bdark:/.test(body)) continue; // has a counterpart in the same string
    const hits = body.match(LIGHT_ONLY_RX);
    if (hits) n += hits.length;
  }
  return n;
}

/**
 * The three utilities that, together in one class string, ARE a card:
 * a card radius, a hairline, and an opaque surface. Any two of them are
 * ordinary layout (a bordered input, a tinted pill, a rounded avatar); all
 * three is the primitive being rebuilt by hand.
 *
 * `border` is deliberately the BARE utility only. `border-b` / `border-input`
 * on their own are a divider and a form control, not a card edge; a real card
 * writes `border` (optionally followed by `border-border-rest` for the colour),
 * which this still matches.
 */
const CARD_RADIUS_RX = /(?:^|[\s:])rounded-(?:xl|2xl|3xl)(?![\w-])/;
const CARD_BORDER_RX = /(?:^|\s)border(?![\w-])/;
const CARD_SURFACE_RX = /(?:^|[\s:])bg-(?:card|background|white|muted)(?:\/\d+)?(?![\w-])/;

/**
 * CLASS_CHUNK_RX is quote-delimited, and an apostrophe in a prose comment
 * ("don't") opens a bogus "string" that swallows the JSX below it — which can
 * then contain a real card's classes AND a lot of unrelated source. Those
 * phantom chunks are worthless as a unit of violation: they appear and vanish
 * on comment edits. A genuine className never contains a JSX tag, so that is
 * the discriminator. It removed 36 phantoms from the initial measurement.
 */
const NOT_A_CLASS_RX = /<[A-Za-z/]/;

/** Card, CardHeader, CardContent, CardFooter, CardTitle… — the primitive's family. */
const CARD_COMPONENT_RX = /^Card/;

/**
 * The name of the JSX opening tag whose ATTRIBUTE LIST contains `idx`, or null
 * if `idx` is not inside a tag (plain JS: a variant map, a cn() call in a
 * helper, a const).
 *
 * Walks each tag forward to its own closing `>`, skipping `>` that sits inside
 * a quoted attribute value or inside a `{…}` expression container (so
 * `className={a > b ? …}` and `content=">"` do not end the tag early). The last
 * tag that has NOT closed by `idx` is the enclosing one.
 *
 * Only ever called for the handful of chunks that already matched the trio, so
 * the rescan-from-BOF cost is irrelevant.
 */
function enclosingJsxTag(src, idx) {
  const TAG_RX = /<\/?([A-Za-z][\w.]*)/g;
  let enclosing = null;
  let m;
  while ((m = TAG_RX.exec(src)) !== null) {
    if (m.index >= idx) break;
    let i = m.index + m[0].length;
    let quote = null;
    let depth = 0;
    let close = -1;
    while (i < src.length) {
      const c = src[i];
      if (quote) {
        if (c === '\\') { i += 2; continue; }
        if (c === quote) quote = null;
      } else if (c === '"' || c === "'" || c === '`') quote = c;
      else if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && depth <= 0) { close = i; break; }
      i++;
    }
    if (close === -1 || close > idx) enclosing = m[1];
  }
  return enclosing;
}

/**
 * Rule 5 — hand-rolled card (RATCHET).
 *
 * `<Card>` was adopted at 55 sites, but ~150 `<div className="rounded-2xl
 * border bg-card p-4">` remain and nothing stopped more from being added. They
 * drift: each one re-picks a radius, an elevation and a padding, so the same
 * visual object renders four slightly different ways across the app, and a
 * change to the card language has to be made ~150 times.
 *
 * The unit of violation is a class STRING, not a match — one card is one
 * `className`. Counting utilities would triple every card and make the number
 * unreadable.
 *
 * `<Card>` usage is the GOAL STATE and must never be flagged. Two exemptions:
 *
 *   • `src/components/ui/card.tsx` — the primitive's own cva definition is
 *     where this class string is supposed to live (CARD_SELF_EXEMPT).
 *   • a class string inside a `<Card…>` tag's attributes — a call site
 *     overriding the primitive's surface (`<Card className="bg-muted …">`) is
 *     using it, not rebuilding it.
 *
 * The second is defensive: it matches 0 chunks today (call sites do not repeat
 * the trio the primitive already supplies). It is here so that converting a
 * hand-rolled card to `<Card>` while keeping its classes can only ever LOWER
 * the count — the ratchet must never punish the migration it exists to drive.
 *
 * Known gap, same shape as rule 4's: a card assembled across expression
 * boundaries — `cn('rounded-2xl border', 'bg-card')` — reads as two non-cards
 * and is missed. Deliberate. Widening this to reason across arguments is how a
 * cheap grep turns into a bad parser; the escape hatch it leaves is obscure
 * enough that nobody reaches for it by accident.
 */
const CARD_SELF_EXEMPT = new Set(['src/components/ui/card.tsx']);

function countHandCards(src) {
  let n = 0;
  for (const m of src.matchAll(CLASS_CHUNK_RX)) {
    const body = m[2];
    if (!CARD_RADIUS_RX.test(body)) continue;
    if (!CARD_BORDER_RX.test(body)) continue;
    if (!CARD_SURFACE_RX.test(body)) continue;
    if (NOT_A_CLASS_RX.test(body)) continue;
    const tag = enclosingJsxTag(src, m.index);
    if (tag && CARD_COMPONENT_RX.test(tag)) continue; // using the primitive
    n++;
  }
  return n;
}

const RULES = ['textPx', 'rawVar', 'hex', 'lightOnly', 'handCard'];
/** Ratchet rules, in report order. `textPx` is zero-tolerance and handled separately. */
const RATCHET_RULES = ['rawVar', 'hex', 'lightOnly', 'handCard'];
const RULE_LABEL = {
  rawVar: 'var(--raw-*) read — use a semantic --q-* token',
  hex: 'hardcoded #hex — use a token',
  lightOnly: 'palette class with no dark: counterpart — use a state-*/--q-* token, or pair it',
  handCard: 'hand-rolled card (rounded + border + bg-* in one class string) — use <Card> from @/components/ui/card',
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
 *   - middleware's unknown-host reject body is built in the edge runtime, which
 *     serves that HTML with no stylesheet attached at all.
 *   - ShareAssetsCard paints the master story image onto a <canvas>, styledQr
 *     builds SVG gradient stops, and MapView hands the service-radius colour to
 *     a maplibre `paint` spec. Canvas pixels, SVG stops and maplibre specs all
 *     take a literal colour string; none of the three can resolve a CSS custom
 *     property.
 *
 * NOT a mirror of EXCEPTION_FILES in
 * src/styles/__tests__/token-enforcement.test.ts — an earlier version of this
 * comment claimed that, and it was wrong. The two lists CANNOT be equal because
 * they feed different mechanisms: that test is a binary pass/fail ("this file
 * holds no raw hex"), so every tolerated file must be listed there or the suite
 * goes red. This script instead counts debt against a per-file frozen baseline,
 * where a tolerated-but-migratable file is better left IN the count so it keeps
 * ratcheting down. So EXCEPTION_FILES is the superset, and this set is only its
 * "physically cannot resolve a var()" core.
 *
 * The difference is therefore load-bearing, and the test for whether a file
 * belongs here is NOT "is it in EXCEPTION_FILES" but the criterion above: could
 * this consumer read a CSS custom property at all? `features/home/constants.ts`,
 * `MasterSidebar.tsx`, `chartPalette.ts` and `profile/stats/page.tsx` all could
 * (SVG `fill` and CSS gradients both accept `var()`), so they stay as debt.
 */
const HEX_EXEMPT = new Set([
  'src/app/layout.tsx',
  'src/components/shared/ThemeColorSync.tsx',
  'src/app/global-error.tsx',
  'src/middleware.ts',
  'src/components/master/ShareAssetsCard.tsx',
  'src/lib/qr/styledQr.ts',
  'src/components/shared/MapView.tsx',
]);

/**
 * Surfaces that render on a FIXED ground, where "does it have a dark: pair?" is
 * the wrong question because the page never flips.
 *
 * Empty on purpose: MasterAuthPage was the sole entry — a bespoke always-dark
 * portal — until it was moved onto the token layer (2026-07-20), which is why
 * this set exists at all. Add a file here only if it genuinely cannot follow
 * the theme, and say why.
 */
const LIGHT_ONLY_EXEMPT = new Set([]);

/**
 * SCOPE, stated so the headline numbers aren't read as more than they are:
 * this scans `.ts`/`.tsx` under src/ only. `globals.css` is NOT scanned, and it
 * holds ~100 hex literals — but that is the foundation layer, which is exactly
 * where literals are SUPPOSED to live, so counting them as "debt" would be
 * wrong. What that exclusion does hide is a literal declared straight on a
 * SEMANTIC (`--q-*`) token, which is a real layering break. That case is
 * covered instead by `src/styles/__tests__/tokens.test.ts`, which asserts
 * per-block that every `--q-*` in `:root` AND in `.dark` references a
 * `var(--raw-*)`. Keep the two in step: this script guards components, that
 * test guards the token file itself.
 */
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

/**
 * Test files are fixtures, not product surface: a test that asserts "#B8960C
 * must never appear" necessarily contains #B8960C, and a component test
 * asserting a chip's classes necessarily contains them. Counting them made
 * token-enforcement.test.ts itself the single largest "hex debtor" in the
 * repo. The sibling test (src/styles/__tests__/token-enforcement.test.ts)
 * already skips them; this now matches.
 */
function isTestFile(rel) {
  return rel.includes('__tests__') || /\.(test|spec)\.[jt]sx?$/.test(rel);
}

function countAll() {
  const counts = { textPx: {}, rawVar: {}, hex: {}, lightOnly: {}, handCard: {} };
  for (const abs of listFiles()) {
    const rel = relative(REPO, abs);
    if (isTestFile(rel)) continue;
    const src = readFileSync(abs, 'utf8');
    for (const rule of Object.keys(RX)) {
      if (rule === 'hex' && HEX_EXEMPT.has(rel)) continue;
      const m = src.match(RX[rule]);
      if (m && m.length) counts[rule][rel] = m.length;
    }
    if (!LIGHT_ONLY_EXEMPT.has(rel)) {
      const lightOnly = countLightOnly(src);
      if (lightOnly) counts.lightOnly[rel] = lightOnly;
    }
    if (!CARD_SELF_EXEMPT.has(rel)) {
      const handCard = countHandCards(src);
      if (handCard) counts.handCard[rel] = handCard;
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
    : {};
  const next = {};
  const refused = [];
  const bootstrapped = [];
  for (const rule of RULES) {
    next[rule] = {};
    const frozen = prev[rule];
    // Introducing a NEW rule is the one case where wholesale enrollment is
    // correct — there is nothing to absorb, the rule has never run. Every
    // subsequent update goes down the ratchet path below. Distinguished by the
    // key being ABSENT, not empty: an empty object means "this rule reached
    // zero", and a new file must still be refused there.
    if (frozen === undefined) {
      next[rule] = { ...counts[rule] };
      bootstrapped.push(`  ${rule}: enrolled ${Object.keys(counts[rule]).length} files, ${total(counts[rule])} violations`);
      continue;
    }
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
  const sorted = Object.fromEntries(RULES.map((r) => [r, sortKeys(next[r])]));
  writeFileSync(BASELINE_PATH, JSON.stringify(sorted, null, 2) + '\n');
  console.log('✓ baseline updated:', BASELINE_PATH);
  if (bootstrapped.length) {
    console.log('\n· new rule(s) enrolled at their current count:\n' + bootstrapped.join('\n'));
  }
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
  : { textPx: {}, rawVar: {}, hex: {}, lightOnly: {}, handCard: {} };

const errors = [];

// Rule 1 — zero tolerance, per-file.
for (const [file, n] of Object.entries(counts.textPx)) {
  errors.push(`  ${file}: ${n}× arbitrary text-[Npx] — use the --text-* ramp (text-2xs…text-5xl)`);
}

// Rules 2 & 3 — PER-FILE ratchet, with a rename escape hatch.
//
// This used to compare per-rule TOTALS only, which meant a +10 regression in
// one file was fully masked by an unrelated −10 cleanup elsewhere in the same
// commit: the guard printed ✓ and the debt shipped. Totals were chosen so a
// pure rename (which moves a frozen count to a "new" path) wouldn't false-fail
// — so keep that property explicitly instead of paying for it everywhere:
//
//   • every file already in the baseline must not exceed its own frozen count;
//   • a file NOT in the baseline is only tolerated while the rule's total has
//     not grown — i.e. its violations are accounted for by baseline entries
//     that disappeared, which is exactly what a rename/move looks like.
//
// A genuinely new file with new debt raises the total and fails, as it should.
for (const rule of RATCHET_RULES) {
  const label = RULE_LABEL[rule];
  const frozen = baseline[rule] ?? {};
  const baseTotal = total(frozen);
  const nowTotal = total(counts[rule]);

  const overBaseline = Object.entries(counts[rule])
    .filter(([f, n]) => f in frozen && n > frozen[f])
    .map(([f, n]) => `      ${f}: ${n} (frozen at ${frozen[f]})`);

  if (overBaseline.length) {
    errors.push(
      `  ${rule} — these files exceed their frozen count — ${label}\n` +
        overBaseline.join('\n') +
        `\n      (net total ${baseTotal} → ${nowTotal}; a cleanup elsewhere does NOT license a regression here)`
    );
  }

  if (nowTotal > baseTotal) {
    const fresh = Object.entries(counts[rule])
      .filter(([f]) => !(f in frozen))
      .map(([f, n]) => `      ${f}: ${n} (not in baseline)`);
    errors.push(
      `  ${rule} debt grew ${baseTotal} → ${nowTotal} (+${nowTotal - baseTotal}) — ${label}` +
        (fresh.length ? `\n${fresh.join('\n')}` : '')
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

console.log(
  `✓ design tokens ok — 0 arbitrary text sizes; raw-token debt ${total(counts.rawVar)}, ` +
    `hex debt ${total(counts.hex)}, theme-blind palette ${total(counts.lightOnly)}, ` +
    `hand-rolled cards ${total(counts.handCard)} ` +
    `(frozen, ratcheting down)`
);
