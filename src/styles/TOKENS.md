# Qleex Design Tokens

Reference document for the Qleex visual system. All tokens are derived from the home page implementation (source of truth).

**Status:** Migration complete. 0 inline hex violations. Enforced by `src/styles/__tests__/token-enforcement.test.ts`.

---

## Token Architecture

Three layers. Components consume **ONLY semantic tokens**.

```
Foundation (raw)     -- brand primitives, never used directly
       |
Semantic (UI)        -- what colors MEAN, components use these
       |
Component aliases    -- optional per-component contracts
```

### Naming Convention

`{category}-{role}`

- Foundation: `--raw-{name}` (e.g., `--raw-violet`)
- Semantic: `--{category}-{role}` (e.g., `--color-primary`, `--surface-tinted`, `--border-rest`)
- No mixing levels in names

---

## Foundation Tokens (raw)

Source: extracted from `src/features/home/` elements.

| Token | Hex | RGB (for alpha) | Source element |
|-------|-----|-----------------|----------------|
| `--raw-violet` | `#7C3AED` | `124, 58, 237` | Primary actions, active states, links |
| `--raw-gold` | `#D4AF37` | `212, 175, 55` | Accent, stars, premium indicators |
| `--raw-dark` | `#1A1625` | `26, 22, 37` | Dark buttons, headings, foreground |
| `--raw-white` | `#FFFFFF` | `255, 255, 255` | Card backgrounds |
| `--raw-warm-white` | `#FAFAF8` | `250, 250, 248` | Page background |
| `--raw-violet-light` | `#F5F0FF` | `245, 240, 255` | Tinted surfaces, hover states |
| `--raw-violet-border` | `#E8DEFF` | `232, 222, 255` | Interactive borders at rest |
| `--raw-violet-focus` | `#C4B5FD` | `196, 181, 253` | Focus rings, hover borders |
| `--raw-violet-muted` | `#F0ECF5` | `240, 236, 245` | Default borders, dividers |
| `--raw-gold-light` | `#FBF7EE` | `251, 247, 238` | Gold tinted surfaces |
| `--raw-gold-border` | `#EDE4CF` | `237, 228, 207` | Gold borders |
| `--raw-gold-text` | `#B8960C` | `184, 150, 12` | Gold text |
| `--raw-text-deep` | `#4B3A6E` | `75, 58, 110` | Deep text, paragraphs |
| `--raw-text-secondary` | `#6B5F85` | `107, 95, 133` | Secondary text, subtitles |
| `--raw-text-muted` | `#8B7FA8` | `139, 127, 168` | Muted text, captions |
| `--raw-text-placeholder` | `#B0A4C8` | `176, 164, 200` | Input placeholders |
| `--raw-footer-surface` | `#F5F3FA` | `245, 243, 250` | Footer background |

---

## Semantic Tokens

Components reference these. Remapping for dark mode = changing only this layer.

### Colors

| Token | Maps to | Purpose |
|-------|---------|---------|
| `--color-primary` | `var(--raw-violet)` | Primary actions, active nav, links |
| `--color-accent` | `var(--raw-gold)` | Accent highlights, stars, premium |
| `--color-foreground` | `var(--raw-dark)` | Primary text, dark buttons |

### Surfaces

| Token | Maps to | Purpose |
|-------|---------|---------|
| `--surface-base` | `var(--raw-warm-white)` | Page background |
| `--surface-card` | `var(--raw-white)` | Card backgrounds |
| `--surface-tinted` | `var(--raw-violet-light)` | Hover bg, active chip bg, icon containers |
| `--surface-gold` | `var(--raw-gold-light)` | Premium surfaces, PENDING badge bg |
| `--surface-footer` | `var(--raw-footer-surface)` | Footer area |

### Borders

| Token | Maps to | Purpose |
|-------|---------|---------|
| `--border-rest` | `var(--raw-violet-muted)` | Default card/section borders |
| `--border-interactive` | `var(--raw-violet-border)` | Input borders, pill borders at rest |
| `--border-focus` | `var(--raw-violet-focus)` | Focus rings, hover borders |
| `--border-gold` | `var(--raw-gold-border)` | Gold accented borders |

### Text

| Token | Maps to | Purpose |
|-------|---------|---------|
| `--text-primary` | `var(--raw-dark)` | Headings, body text |
| `--text-deep` | `var(--raw-text-deep)` | Paragraphs, descriptions |
| `--text-secondary` | `var(--raw-text-secondary)` | Subtitles, footer links |
| `--text-muted` | `var(--raw-text-muted)` | Captions, timestamps |
| `--text-placeholder` | `var(--raw-text-placeholder)` | Input placeholders |
| `--text-gold` | `var(--raw-gold-text)` | Gold text, dark gold labels |

### States

Two families, and picking the wrong one is the single most common colour bug
in this repo.

**Tint / text tokens** — utilities `text-state-*`, `bg-state-*/10`,
`border-state-*/30`. These are *remapped* in `.dark` (they lighten, so they read
against a dark ground). Never put white text on them: in dark they are light.

| Token | Light | Dark | Purpose |
|-------|-------|------|---------|
| `--q-state-success` | `#047857` | `#34D399` | Success text + `/10` tint |
| `--q-state-error` | `#DC2626` | `#F87171` | Error text + `/10` tint |
| `--q-state-warning` | `#B45309` | `#FBBF24` | Warning text + `/10` tint |
| `--q-state-info` | `#1D4ED8` | `#60A5FA` | Info text + `/10` tint |

**Solid-fill tokens** — for a saturated fill that carries **white** text
(destructive buttons, count badges). Identical in both themes on purpose: the
tint tokens above drop to 2.1–2.3:1 under white once dark lightens them.

| Token | Value | Contrast vs white |
|-------|-------|-------------------|
| `--q-state-error-solid` | `#DC2626` | 4.83:1 |
| `--q-state-success-solid` | `#047857` | 5.48:1 |
| `--q-state-warning-solid` | `#B45309` | 5.90:1 |

**Ink on the gold accent.** `--q-accent` is brand gold and does not flip, so
its ink must not flip either — and cannot be white (1.9:1).

| Token | Value | Purpose |
|-------|-------|---------|
| `--q-on-accent` | `var(--raw-dark)` | Text/icons on `bg-accent` (7.8:1) |

Every pair above is asserted per theme in
`src/styles/__tests__/token-contrast.test.ts` — retune a token freely, but its
partner has to keep up.

### Gradients & Shadows

| Token | Value | Purpose |
|-------|-------|---------|
| `--gradient-brand` | `linear-gradient(90deg, var(--raw-violet), var(--raw-gold))` | Logo, accent text, progress bars |
| `--shadow-elevated` | `0 4px 12px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.04)` | Subtle card lift |
| `--shadow-lifted` | `0 8px 24px rgba(0,0,0,0.1), 0 2px 8px rgba(0,0,0,0.04)` | Hover state, prominent cards |

**Brand shadow scale.** There were 24 one-off arbitrary shadow utilities — each
inlining an rgba of a foundation-ramp channel token at its own blur and alpha —
for what is five steps; use a step, don't invent an alpha.

> Written in words on purpose: Tailwind v4 scans this file for class candidates,
> so spelling such a utility out literally (brackets + a `--raw-` wildcard) makes
> it a real candidate that compiles to invalid CSS and 500s every route under
> `next dev`. Don't paste one back in.

| Token | Purpose |
|-------|---------|
| `--shadow-brand-ring` / `-ring-strong` / `-ring-lifted` | Focus + selected rings |
| `--shadow-error-ring` | Invalid-field ring |
| `--shadow-brand-sm` / `-sm-hover` | Chips, small controls |
| `--shadow-brand-md` | Cards, popovers |
| `--shadow-brand-lg` / `-xl` | Primary CTAs, hover peaks |
| `--shadow-brand-hover` / `-hover-soft` | Brand-tinted card hover |
| `--shadow-brand-elevated`, `--shadow-hairline-lift` | Composites (brand tint + black base) |
| `--shadow-gold-sm` / `-gold-lg` | Gold-accented surfaces |

**Ambient washes** — the decorative tints behind marketing / help / reviews
pages. Components consume these, never `rgba(var(--raw-*-rgb), α)` directly.

| Token | Purpose |
|-------|---------|
| `--ambient-page` / `-hero` / `-section` / `-footer` | Full-bleed radial stacks |
| `--wash-card-violet` / `-gold` / `-glow` / `-duo` | Tinted card faces |
| `--glow-orb-violet` / `-gold` | Blurred corner orbs |

---

## Typography

| Token | Value | Usage |
|-------|-------|-------|
| `--font-display` | `'Lora', serif` | Headings, logo, card titles, stat numbers |
| `--font-body` | `'Inter', sans-serif` | Body, UI, labels, buttons, admin |

### Lora Usage Rules

**Use Lora (`font-display`) for:**
- Logo text
- Hero headlines (spacious density)
- Section headings (spacious/comfortable density)
- Card titles (master/salon names)
- Stat numbers (dashboard KPIs)
- Price display

**NEVER use Lora for:**
- Admin/support page content (compact density)
- Table cells, form labels, button text
- Nav items, badges, captions
- Body text, descriptions
- Anything in the compact density tier

---

## Motion Tokens

### Durations

| Token | Value | Usage |
|-------|-------|-------|
| `--duration-fast` | `150ms` | Feedback (press, hover) |
| `--duration-normal` | `300ms` | Entry/exit transitions |
| `--duration-slow` | `500ms` | Sheet/overlay open |

### Easings

| Token | Value | Usage |
|-------|-------|-------|
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | Most transitions |
| `--ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Bouncy feedback |

### Motion Categories & Reduced-Motion Behavior

| Category | Examples | `prefers-reduced-motion` |
|----------|----------|--------------------------|
| Entry | fade-up, scale-in | Skip, show immediately |
| Exit | fade-out, scale-out | Skip, hide immediately |
| Feedback | button press, input focus | Reduce to opacity only |
| Loading | shimmer, spinners | Keep spinner, remove shimmer |
| Reveal | scroll-triggered | Skip, show immediately |
| Emphasis | highlight ring, status pulse | Skip |

---

## Dark Mode Policy

**Status: Clean defer.**

- Dark mode NOT implemented. No `.dark {}` block with placeholders.
- When implementing dark mode: remap **semantic tokens only** (not foundation).
- Foundation tokens stay unchanged. Semantic layer switches values.
- This is a one-layer change by design.

---

## Enforcement Rules

### Banned patterns (in `src/**/*.tsx`, excluding test files)

1. Inline hex matching foundation colors: `#7C3AED`, `#D4AF37`, `#1A1625`, etc.
2. Inline `fontFamily: "'Lora'"` or `fontFamily: 'Lora'`
3. Arbitrary Tailwind hex values: `bg-[#...]`, `text-[#...]`, `border-[#...]`
4. **Theme-blind palette classes** — a Tailwind palette utility (`bg-amber-50`,
   `text-gray-700`, `border-red-200`) in a class string with no `dark:` variant
   anywhere in it. A palette colour is fixed; it does not flip, so it glares or
   vanishes in the other theme. Either use a semantic token (`state-*`, `--q-*`,
   `bg-muted`), or — when the hue itself is the information (audit categories,
   client segments, chart series) — keep the family and declare the pair:
   `bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300`.

### Allowed exceptions

1. SVG `fill="currentColor"` / `stroke="currentColor"` (inherits from parent)
2. `rgba(var(--raw-*-rgb), 0.x)` — alpha via CSS custom properties
3. Inline `style` for non-color layout values (width, height, transform, position)
4. Complex gradient `background` in inline style — must use `var(--raw-*)` references
5. Third-party wrappers (Recharts config) — documented per-file exceptions
6. Constants with gradient strings — must use `var()` references

### Enforcement mechanism

- `src/styles/__tests__/token-enforcement.test.ts` — grep-based test
- Runs in CI, blocks PRs with violations
- Reports per-file violation count during migration

---

## Component Variant Governance

Before adding a new variant to any shadcn component, document:

1. **Semantic purpose** — what it means, not how it looks
2. **Target use cases** — minimum 2 distinct consumers
3. **Non-overlap proof** — why existing variants don't serve this need
4. **Accessibility** — contrast ratio, focus visible behavior
5. **Examples** — where it will be used

---

## Extraction Criteria

A component belongs in `src/components/shared/` only if:

- Used in **3+ places** with the same contract, OR
- **Cross-domain** (client + master + admin), OR
- Core **design-system primitive**

Otherwise: domain-specific (`src/features/`, `src/app/master/components/`).

---

## Density Tiers

| Tier | Where | Font | Gradients | Spacing |
|------|-------|------|-----------|---------|
| **Spacious** | Home, Auth, Master Profile hero | Lora for headings | Yes (radial blobs, glass) | `py-16 sm:py-24` |
| **Comfortable** | Bookings, Favorites, Profile, Dashboard | Lora for titles only | No | `py-12 sm:py-16` |
| **Compact** | Admin tables, Services, Schedule | Inter only | Never | `py-4 sm:py-6` |

---

## Token-to-Tailwind Class Mapping

Migration reference: what replaces what.

| Inline pattern | Token class |
|----------------|-------------|
| `text-[#7C3AED]` | `text-primary` |
| `bg-[#7C3AED]` | `bg-primary` |
| `text-[#D4AF37]` | `text-accent` |
| `fill-[#D4AF37]` | `fill-accent` |
| `text-[#1A1625]` | `text-foreground` |
| `bg-[#1A1625]` | `bg-foreground` |
| `bg-[#F5F0FF]` | `bg-surface-tinted` |
| `bg-[#FBF7EE]` | `bg-surface-gold` |
| `bg-[#FAFAF8]` | `bg-surface-base` |
| `bg-[#F5F3FA]` | `bg-surface-footer` |
| `border-[#F0ECF5]` | `border-rest` |
| `border-[#E8DEFF]` | `border-interactive` |
| `border-[#C4B5FD]` | `border-focus` |
| `border-[#EDE4CF]` | `border-gold` |
| `text-[#4B3A6E]` | `text-deep` |
| `text-[#6B5F85]` | `text-secondary` |
| `text-[#8B7FA8]` | `text-muted` |
| `text-[#B0A4C8]` | `text-placeholder` |
| `text-[#B8960C]` | `text-gold` |
| `style={{ fontFamily: "'Lora', serif" }}` | `className="font-display"` |
