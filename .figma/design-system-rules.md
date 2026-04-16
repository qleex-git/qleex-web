# Qleex Design System Rules

> This document describes the design system for **qleex-web**.
> Use it when translating Figma designs into code and vice versa.

**Migration status:** New design system applied to Home page, Masters catalog, Master dashboard. Other pages still use legacy shadcn tokens — migration in progress.

---

## 1. Token Architecture (NEW — Etap 2)

Three-layer token system in `src/app/globals.css`. Components use ONLY semantic tokens.

### Foundation Tokens (raw — never use directly in components)

| Token | Hex | Purpose |
|-------|-----|---------|
| `--raw-violet` | `#7C3AED` | Brand violet |
| `--raw-gold` | `#D4AF37` | Brand gold accent |
| `--raw-dark` | `#1A1625` | Dark foreground |
| `--raw-white` | `#FFFFFF` | White |
| `--raw-warm-white` | `#FAFAF8` | Page background |
| `--raw-violet-light` | `#F5F0FF` | Tinted surfaces |
| `--raw-violet-border` | `#E8DEFF` | Interactive borders |
| `--raw-violet-focus` | `#C4B5FD` | Focus rings |
| `--raw-violet-muted` | `#F0ECF5` | Default borders, dividers |
| `--raw-gold-light` | `#FBF7EE` | Gold surfaces |
| `--raw-gold-border` | `#EDE4CF` | Gold borders |
| `--raw-gold-text` | `#B8960C` | Gold text |
| `--raw-text-deep` | `#4B3A6E` | Deep purple text |
| `--raw-text-secondary` | `#6B5F85` | Secondary text |
| `--raw-text-muted` | `#8B7FA8` | Muted/caption text |
| `--raw-text-placeholder` | `#B0A4C8` | Input placeholders |
| `--raw-footer-surface` | `#F5F3FA` | Footer background |
| `--raw-success` | `#059669` | Success state |
| `--raw-error` | `#DC2626` | Error state |

### Semantic Tokens (components use these via Tailwind classes)

| Tailwind Class | Semantic Token | Maps To |
|----------------|---------------|---------|
| `text-primary`, `bg-primary` | `--q-primary` | `--raw-violet` |
| `text-accent`, `bg-accent`, `fill-accent` | `--q-accent` | `--raw-gold` |
| `text-foreground`, `bg-foreground` | `--q-foreground` | `--raw-dark` |
| `bg-surface-base` | `--q-surface-base` | `--raw-warm-white` |
| `bg-surface-tinted` | `--q-surface-tinted` | `--raw-violet-light` |
| `bg-surface-gold` | `--q-surface-gold` | `--raw-gold-light` |
| `bg-surface-footer` | `--q-surface-footer` | `--raw-footer-surface` |
| `border-rest` | `--q-border-rest` | `--raw-violet-muted` |
| `border-interactive` | `--q-border-interactive` | `--raw-violet-border` |
| `border-focus` | `--q-border-focus` | `--raw-violet-focus` |
| `border-gold` | `--q-border-gold` | `--raw-gold-border` |
| `text-deep` | `--q-text-deep` | `--raw-text-deep` |
| `text-secondary` | `--q-text-secondary` | `--raw-text-secondary` |
| `text-muted` | `--q-text-muted` | `--raw-text-muted` |
| `text-placeholder` | `--q-text-placeholder` | `--raw-text-placeholder` |
| `text-gold` | `--q-text-gold` | `--raw-gold-text` |
| `text-state-success` | `--q-state-success` | `--raw-success` |
| `text-state-error` | `--q-state-error` | `--raw-error` |

### Gradients & Shadows

| Token | Value |
|-------|-------|
| `--gradient-brand` | `linear-gradient(90deg, var(--raw-violet), var(--raw-gold))` |
| `--shadow-elevated` | `0 4px 12px rgba(0,0,0,0.06)` |
| `--shadow-lifted` | `0 8px 24px rgba(0,0,0,0.1)` |
| `--shadow-glow-violet` | `0 8px 28px rgba(124,58,237,0.25)` |
| `--shadow-glow-gold` | `0 8px 28px rgba(212,175,55,0.3)` |

### Legacy Tokens (still in use on unmigrated pages)

The old OKLch shadcn tokens (`--primary`, `--background`, `--card`, etc.) remain in globals.css and are used by pages not yet migrated. Both systems coexist. New pages MUST use semantic tokens above.

---

## 2. Typography

### Fonts

| Font | CSS Class | Role |
|------|-----------|------|
| **Lora** (serif) | `font-display` | Display headings, logo, card titles, stat numbers |
| **Inter** (sans) | default (no class needed) | Body, UI, labels, buttons, admin content |

Both loaded globally via `next/font/google` in `src/app/layout.tsx`.

### Lora Usage Rules

**Use `font-display` for:**
- Logo text (gradient)
- Hero headlines (spacious density)
- Section headings (spacious/comfortable)
- Card titles (master/salon names)
- Stat numbers, prices

**NEVER use `font-display` for:**
- Admin/support pages (compact density)
- Table cells, form labels, button text, nav items
- Badges, captions, body text

### Scale (reference)

| Name | Size | Weight | Typical use |
|------|------|--------|-------------|
| Display | 48-64px | Lora 600 | Hero headline |
| Heading L | 24-36px | Lora 600 | Section titles |
| Heading M | 18-20px | Lora 600 | Card titles, subsections |
| Body | 14-16px | Inter 400-500 | Paragraphs, descriptions |
| Caption | 12-13px | Inter 400 | Timestamps, secondary info |
| Label | 14px | Inter 500-700 | Buttons, nav, form labels |

---

## 3. Component Variants (NEW)

New brand variants added alongside existing shadcn defaults.

### Button (`src/components/ui/button.tsx`)

| Variant | Class | Purpose |
|---------|-------|---------|
| `dark` | `bg-foreground text-background rounded-full` | Primary CTA (hero, login, booking) |
| `outline-subtle` | `border-interactive text-text-secondary hover:bg-surface-tinted` | Secondary actions (filters, city picker) |
| *existing* | `default`, `destructive`, `outline`, `secondary`, `ghost`, `link` | Legacy + standard |

### Badge (`src/components/ui/badge.tsx`)

| Variant | Visual | Purpose |
|---------|--------|---------|
| `accent` | violet tint bg, violet text | Category/service tags |
| `premium` | gold bg, gold text, gold border | Premium status, PENDING |
| `status-success` | green tint | CONFIRMED, online |
| `status-error` | red tint | CANCELLED, errors |

### Card (`src/components/ui/card.tsx`)

| Variant | Visual | Purpose |
|---------|--------|---------|
| `featured` | gold border + gold surface | Featured master cards |

### Tabs (`src/components/ui/tabs.tsx`)

| Variant | Visual | Purpose |
|---------|--------|---------|
| `pill` | rounded-full, dark active bg | Sort chips, period selectors |

### Other Updates
- **Avatar** fallback: `bg-surface-tinted text-primary`
- **Skeleton**: shimmer animation (`motion-shimmer`) instead of pulse
- **Sheet** bottom: `rounded-t-3xl`
- **Dialog**: `rounded-2xl border-rest`
- **Sonner**: token-mapped CSS vars

---

## 4. Shared Components (NEW)

| Component | File | Purpose |
|-----------|------|---------|
| `GradientText` | `shared/GradientText.tsx` | Reusable violet→gold gradient text |
| `GlassContainer` | `shared/GlassContainer.tsx` | Glass morphism wrapper (hero search, auth) |
| `ErrorState` | `shared/ErrorState.tsx` | Branded error with retry button |
| `EmptyState` | `shared/EmptyState.tsx` | Updated with brand colors + font-display |
| `PageHeader` | `layout/PageHeader.tsx` | Now supports `density` prop for font control |

---

## 5. Motion System (`src/styles/motion.css`)

### Duration Tokens
- `--duration-fast`: 150ms (feedback)
- `--duration-normal`: 300ms (entry/exit)
- `--duration-slow`: 500ms (sheets/overlays)

### Easing Tokens
- `--ease-out`: `cubic-bezier(0.16, 1, 0.3, 1)` — most transitions
- `--ease-spring`: `cubic-bezier(0.34, 1.56, 0.64, 1)` — bouncy feedback

### Utility Classes
| Class | Animation | Use for |
|-------|-----------|---------|
| `motion-fade-up` | fade + translate Y | Card/section entrance |
| `motion-fade-in` | opacity only | Step transitions |
| `motion-scale-in` | scale + fade | Dialog entrance |
| `motion-sheet-up` | translate Y 100%→0 | Bottom sheets |
| `motion-shimmer` | gradient sweep | Skeleton loading |
| `motion-press` | scale 0.97→1 | Button feedback |
| `motion-delay-{1-8}` | stagger delays | Staggered lists |
| `animate-error-shake` | horizontal shake | Validation errors |
| `animate-highlight-ring` | ring pulse | Status changes |

All animations disabled under `prefers-reduced-motion: reduce`.

---

## 6. Density Tiers

| Tier | Pages | Typography | Gradients/Glass |
|------|-------|-----------|----------------|
| **Spacious** | Home, Auth, Master Profile hero | Lora headings, 48-64px | Yes |
| **Comfortable** | Bookings, Favorites, Dashboard | Lora for titles only | No |
| **Compact** | Admin tables, Services, Schedule | Inter only | Never |

---

## 7. Enforcement

- Token enforcement test: `src/styles/__tests__/token-enforcement.test.ts`
- Bans inline hex matching foundation colors in `.tsx` files
- Bans inline `fontFamily: 'Lora'`
- Runs in CI
- Full policy in `src/styles/TOKENS.md`

---

## 8. Pages with New Design (reference for Figma)

| Page | Status | Key elements |
|------|--------|-------------|
| **Home** (`src/features/home/`) | DONE | Gradient hero, glass search, categories, recommended, new masters, collections, how-it-works, CTA, FAQ, city search, footer |
| **Masters catalog** (`src/app/masters/`) | Restyled | Token colors, Lora names, gold stars, branded filters |
| **Master dashboard** (`src/app/master/dashboard/`) | Restyled | Lora stat numbers, violet/gold accents, branded cards |
| **Master sidebar** | Restyled | Gradient logo, violet active nav |
| **TopBar** | Restyled | Gradient logo, violet active, dark login button |
| **Auth** | AuthSheet modal | Bottom sheet, not separate page |
| All other pages | Legacy styling | Use old shadcn tokens, not yet migrated |

---

## 9. Figma File

**V1 file (archived):** `PCjFAQ8nSxBteYpAHXVcvX` — 43 frames. NOT the visual base. Reference only for screen inventory.

**Design system library:** To be created with tokens + components matching this document.
