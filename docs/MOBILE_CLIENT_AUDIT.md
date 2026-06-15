# Mobile Client Audit (Phase 2)

> Static, code-grounded audit of the **client-facing** mobile surface, taken after the
> Phase-1 chrome fix (commit `53cf1a6`). Feeds the Phase-3 elevation backlog. Findings are
> code-level (file:line); runtime metrics (CLS, FPS) are **structural estimates** pending a
> 375/390 stack-up run. Every CRITICAL/HIGH below was re-verified against current code —
> one headline "CRITICAL" from the raw audit was **disproven** (see §0).

## 0. Disproven / corrected claims (do NOT action)

- **"No bottom-nav padding reserve → content hidden on /bookings, /favorites,
  /notifications, /profile, /settings"** — **FALSE POSITIVE.** `app/layout.tsx` renders
  `{children}` (L171) before `<BottomNav/>` (L176), and `BottomNavShell` emits an in-flow
  spacer of `h-[calc(var(--bottom-nav-h)+var(--sai-bottom))]` (BottomNavShell.tsx:60)
  before its fixed nav. The reserve is **global**; per-page `pb-8`/`pb-12` is additive.
  Adding `pb-[calc(var(--bottom-nav-h)…)]` per page would **double-reserve** (large empty
  gap above the nav). No action.
- **"No mobile search on home"** — overstated. `HomeTopBar` has **no search field at all**
  (by design); home is hero + browse CTA, search lives on `/masters`. Treat as a Phase-3
  *enhancement* (optional hero search shortcut), not a bug.
- **E1 sticky booking bar** — already correct (`z-40` + offset clears nav). Verified Phase 1.

## 1. Chrome scorecard (post Phase-1)

| Surface | H-scroll@375 | Overlap/z | Tap≥44 | vh | Loading/empty | Motion | Verdict |
|---|---|---|---|---|---|---|---|
| TopBar (non-home) | OK | OK (z-40) | OK¹ | svh OK | hydration placeholder OK | OK | **Good** |
| HomeTopBar | OK | OK (z-40) | OK (44 after P1) | OK | placeholder OK | scroll ramp OK; banner fade lacks reduced-motion² | **Good** |
| BottomNav | OK | OK (z-50) | OK | OK | **badge has no reserved width → CLS when unread loads** | OK | **Minor** |
| TopBannerStack | OK | OK (z-45) | n/a | OK | CLS-guarded (ResizeObserver) | fade not reduced-motion-gated² | **Minor** |
| StickyActionBar | OK | OK (z-20) | OK | OK | static `h-[60px]` spacer may mismatch tall content | OK | **Minor** |

¹ TopBar popover close-button + rows ≥44 after Phase 1; lacks `focus-visible` ring (LOW).
² `prefers-reduced-motion` not consistently honored — recurring Phase-3 theme.

## 2. Booking-funnel scorecard

| Surface | Notable findings (file:line) | Sev |
|---|---|---|
| MastersCatalogPage | Grid flex-safe; filter FAB `z-50` clears nav but **doesn't scroll-away** on short lists (MastersCatalogPage.tsx ~301/307) | MED |
| FeaturedSection (carousel) | **No carousel a11y** (`role`/`aria-roledescription`/labelled dots); next/prev hidden on mobile; page dots ~28px <44; JS `translateX` 900ms vs scroll-snap | **HIGH** |
| MasterProfilePage | Hero uses `next/image` sizes (CLS OK); sticky book button no `focus-visible` ring | MED |
| BookingSheet / steps | `max-h-[min(85svh,720px)]` OK; step-transition motion not confirmed reduced-motion-gated; slot grid tap OK | MED |
| BookingStepConfirm | Consent checkbox / payment selector tap-size unverified (read at impl) | MED |

## 3. Account & content scorecard (page bodies; bottom-reserve is global per §0)

| Page | Real findings (verified) | Sev |
|---|---|---|
| /bookings | Tabs `px-5 py-2.5` ≈40px (<44 marginal); search input `py-2.5` ≈40px | MED |
| /favorites | Sort toggles <44; no search for long lists; card image dims to confirm | MED |
| /notifications | Item ≈48px OK; "mark all read" contrast LOW; good SSR `now`-param guard | LOW |
| /profile | Edit pencil `size-10` (40px) <44; section header `text-[11px]` weak; NavCard no `:active` | MED |
| /settings/privacy | Back link ≈24px (**hard to tap**); cookie-grid label wrap risk @375 | MED |
| /cities | **City buttons `px-4 py-2` ≈32px — clearly <44** (cities/page.tsx:51,69) | **HIGH** |
| /categories | Chips `px-4 py-4` OK height, but **no `truncate`** → long names wrap/misalign icon | MED |
| /help, /help-center | Accordion rotate not reduced-motion-gated; no FAQ search (14+ Qs); CTA hierarchy flat | MED |
| /about | Stat grid `grid-cols-3` cramped @375; CTAs equal-weight | LOW |
| /legal, /terms, /privacy | Static text; cards lack `:active`; no in-page anchors | LOW |

## 4. Cross-cutting themes (drive Phase-3)

1. **Tap-target floor <44px** in page bodies (cities, profile pencil, settings back link,
   sort toggles, bookings tabs/search). A shared `--tap` minimum should be enforced.
2. **`prefers-reduced-motion` not honored** (accordion rotate, banner/carousel fades,
   step transitions). Phase-3 motion layer must gate all of these via `useReducedMotion`.
3. **No `:active` press feedback** on mobile cards/links (NavCard, legal cards, chips).
4. **Carousel a11y + mobile affordance** (FeaturedSection) — the single biggest funnel gap.
5. **Mobile contextual header** (the Phase-3 core): TopBar still carries a desktop-style
   search row on mobile; the bottom nav already owns navigation. Slim, per-surface headers
   (back + title + ≤1 action) are the elevation target.
6. **Polish/consistency**: section-header sizing, truncation, FAB scroll-away, badge width
   reservation, focus-visible rings.

## 5. Prioritized Phase-3 backlog

**P1 — Elevation core**
- `ClientMobileHeader` primitive (flag-gated, default-off): back + title + ≤1 action; bottom
  nav owns nav. Roll out funnel → account → content. (RESPONSIVE_CONTRACTS §11 row added.)
- Motion/micro-interaction layer: spring/easing tokens, 200–500ms, GPU `transform`/`opacity`,
  **global `prefers-reduced-motion` gate**, skeleton→content shimmer, press/tap feedback.

**P2 — Funnel polish**
- FeaturedSection: carousel semantics + mobile prev/next + 44px dots + scroll-snap.
- Catalog filter FAB scroll-away; sticky book button + back buttons get `focus-visible`.

**P3 — Tap-target & consistency sweep (page bodies)**
- Enforce `min-h-[var(--tap)]` on cities buttons, /profile pencil, /settings back link,
  /favorites sort, /bookings tabs+search. Add `:active` press states. Add `truncate` to
  category chips. Reserve bottom-nav badge width. Bump /profile section headers.

**P4 — Content UX**
- FAQ search (/help-center), favorites search, CTA hierarchy (/help, /about), in-page
  anchors (/legal). Optional home hero search shortcut.

**Deferred from Phase 1 (non-client `vh`)**
- `min-h-[60vh]` centering on auth/error/not-found/offline/payment-return pages and
  `BusinessLanding` `min-h-screen` — convert to `dvh`/`svh` where they are real overlays;
  leave pure centering wrappers. Low priority, non-funnel.

## 6. Backlog status (updated after Phase 3C/3D)

| Item | Status |
|---|---|
| ClientMobileHeader (contextual header) | ✅ Shipped flag-gated default-off (`NEXT_PUBLIC_CONTEXTUAL_HEADER`) |
| Motion layer / press feedback | ✅ Global reduced-motion reset + `active:` states |
| Carousel a11y (FeaturedSection) | ✅ Shipped (Phase 3A) |
| Tap-target & consistency sweep | ✅ Shipped (Phase 3A) |
| Popover/dropdown overflow | ✅ Shipped at primitive level (Phase 3B) |
| Map mobile (cooperative gestures, safe-area) | ✅ Shipped (Phase 3B) |
| Catalog filter FAB scroll-away | ✅ Shipped (Phase 3D) |
| FAQ search (/help-center) | ✅ Shipped (Phase 3D) |
| Favorites name search | ✅ Shipped (Phase 3D) |
| Home search shortcut | ✅ Already exists (hero search + bottom-nav Masters tab) |
| `focus-visible` rings on sticky book / back buttons | ☐ Remaining (LOW) |
| CTA hierarchy (/help, /about) | ☐ Remaining (LOW) |
| In-page anchors (/legal) | ☐ Remaining (LOW) |
| Non-client `vh` (auth/error pages) → dvh/svh | ☐ Remaining (LOW, deferred from P1) |

The contextual header awaits a device-validation window (375/390px) before ramping
the flag — code is complete and default-off.

---
*Method: static analysis at `qleex-web@53cf1a6`. CRITICAL/HIGH re-verified against code;
MED/LOW cite agent findings to confirm at implementation. No runtime metrics captured.*
