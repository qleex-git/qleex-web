# Responsive Surface Contracts

> This document is the **control plane** for the responsive platform. No page migration
> starts without these contracts frozen. All primitives implement these rules.

---

## 1. Surface Taxonomy

Every admin/support page maps to exactly one surface type. Surface type determines
allowed primitives, density, and sticky behavior.

| Surface Type | Pages | Allowed Primitives | Density | Sticky |
|---|---|---|---|---|
| **DataQueue** | admin/bookings, users, payments, payouts, audit; support/bookings, users, payouts | PageContainer(wide), PageHeader, DataSurface, FilterDrawer, MobileDataCard | compact | toolbar (DataSurface) |
| **Dashboard** | admin/page, support/page | PageContainer(wide), PageHeader, KPI grid, DataSurface (recent only) | compact | none |
| **ListDetail** | admin/bookings (split), support/tickets | PageContainer(wide), PageHeader, SplitViewLayout, DataSurface (list region) | compact | toolbar in list |
| **Analytics** | admin/analytics/* | PageContainer(wide), PageHeader (breadcrumbs), chart containers | compact | none |
| **MediaReview** | admin/portfolio | PageContainer(wide), PageHeader, responsive grid | comfortable | none |
| **Form** | master/services, schedule, profile, portfolio | PageContainer(standard), PageHeader, StickyActionBar | comfortable | StickyActionBar |
| **Settings** | client/profile, notification prefs | PageContainer(narrow), PageHeader | comfortable | none |

**Anti-pattern**: a page using DataSurface inside a Form surface, or SplitViewLayout inside Analytics.

---

## 2. Primitive Ownership Matrix

| Primitive | Owns | Does NOT Own |
|---|---|---|
| **PageContainer** | Width constraint (`max-w-*`), horizontal padding, semantic `<main>` | Vertical spacing, sticky behavior, shell chrome |
| **PageHeader** | Page title (`<h1>`), breadcrumbs (`<nav><ol>`), action slot | Sticky (NOT sticky), toolbar/filter, navigation state |
| **StickyActionBar** | Mobile-only fixed bottom action area, spacer reservation | Filter behavior, list state, desktop toolbar |
| **DataSurface** | Loading/empty/error states, table/card dual render, toolbar sticky, pagination slot, density | Filter state, item selection, navigation, row data |
| **MobileDataCard** | Card layout (title/subtitle/status/metadata/actions), touch targets | Domain semantics, navigation, data fetching |
| **FilterDrawer** | Desktop inline / mobile sheet toggle, active count badge | Filter state management, field rendering, URL sync |
| **SplitViewLayout** | Desktop grid split, mobile detail sheet, empty placeholder | Selected item state, route sync, scroll preservation |

**Rule**: if you need behavior not owned by a primitive, implement it in the **page**, not by extending the primitive.

---

## 3. Filter Semantics

| Mode | When to Use | Apply/Reset Buttons | URL Sync |
|---|---|---|---|
| **instant** (default) | Client-side filtering. Latency < 16ms. Search text, status pills. | Hidden | Mirror to searchParams for bookmarkability |
| **draft** | Server-side filtering. Date ranges, multi-selects with API cost. | Shown | URL updates only on Apply |

FilterDrawer accepts `mode?: 'instant' | 'draft'`.

**URL contract**: filter values MUST be reflected in URL searchParams. Opening a link with `?status=PENDING&q=anna` must restore filters.

---

## 4. SplitView Navigation Contract

| Scenario | Desktop (lg+) | Mobile (<lg) |
|---|---|---|
| Select item | `?selected={id}` query param | Route push or sheet open |
| Browser back | Removes `?selected` → list only | Returns to list |
| Page refresh | Restores selection from URL | Restores detail if on detail route |
| Deep link | Shows detail panel | Opens detail page/sheet |
| Item deleted/filtered out | Clear selection → empty detail | Auto-close sheet |
| Filter change | Keep selection if item still visible, else clear | N/A |
| Keyboard | Arrow keys in list, Escape closes detail | N/A |

**Rule**: selected entity ID MUST be in URL. Local-only selection state is forbidden for ListDetail surfaces.

---

## 5. Data-List Interaction Rules

| Rule | Specification |
|---|---|
| Row/card keys | Domain entity ID only. **Never array index.** |
| Row click | Navigate to detail (SplitView select or route push). NO row click if inline actions present — use dedicated "Open" action instead. |
| Action click | `stopPropagation` on each `<Button>` individually. Not on wrapper div. |
| Stale refetch | `isLoading && items.length > 0` → opacity-50 overlay + spinner. NOT skeleton replacement. |
| Empty state | `items.length === 0 && !isLoading` → empty component. |
| Loading state | `items.length === 0 && isLoading` → skeleton cards (mobile) + skeleton rows (desktop). |
| Error state | Error takes precedence over ALL other states. |
| State priority | Error > Loading (empty) > Stale refetch > Empty > Content |
| Pagination | Page owns state. DataSurface renders in pagination slot. |
| Density | Prop. `compact`: px-3 py-2, text-xs headers. `comfortable`: px-4 py-3, text-sm headers. |
| Toolbar | DataSurface owns sticky: `sticky top-0 z-10 bg-background/95 backdrop-blur`. |
| Metadata | Every metadata item SHOULD have icon or label prefix for operator context. |

### Mobile Detail Affordance

| Rule | Specification |
|------|---------------|
| Tappable entity cards | Cards representing entities with available detail MUST have `onClick` OR expose a visible primary action CTA. |
| Dead-end prohibition | Forbidden. If no detail exists, card must explain why or offer alternate action. |
| Sheet minimum fields | Mobile detail sheet MUST show enough info for operator's next decision: |
| - Booking | master, service, date, duration, status, payment status |
| - Audit event | action, actor, entity type+id, reason (full), timestamp, IP |
| - Payment | amount, provider, status, age, hold expiry |

---

## 6. Density & Operator Efficiency

| Rule | Value |
|---|---|
| Admin/support table cell | `px-3 py-2` (compact) |
| Admin/support header | `text-xs font-medium text-muted-foreground` |
| Touch target minimum | 44px (`--tap`) on ALL interactive elements |
| No horizontal scroll | 375px: none on any page. 320px: none except chart-heavy analytics (card fallback). |
| Max-width | Admin default `max-w-5xl`. Opt-in `max-w-6xl` for wide tables. |
| Pagination default | 50 items per page, max 200. |

---

## 7. Accessibility Invariants

Built into primitives. NOT patched after migration.

| Primitive | A11y Contract |
|---|---|
| PageContainer `as="main"` | `id="main-content"` for skip-nav |
| PageHeader | `<h1>` title. Breadcrumbs: `<nav aria-label="Breadcrumb"><ol><li aria-current="page">` |
| StickyActionBar | Mobile: `role="toolbar" aria-label="Actions"`. Desktop: plain `<div>`. |
| DataSurface | `role="region" aria-label={label}`. `aria-busy={isLoading}`. |
| MobileDataCard (clickable) | `role="button" tabIndex={0}` with focus ring. |
| FilterDrawer (mobile sheet) | `role="dialog"`, focus trap, focus restore on close. |
| SplitViewLayout | Detail: `aria-live="polite"`. List items: `aria-selected="true"` on active. |

**Heading rule**: exactly 1 `<h1>` per page (from PageHeader). Sections use `<h2>`, `<h3>`.

---

## 8. Performance Constraints

| Constraint | Enforcement |
|---|---|
| DOM duplication | Allowed only for CSS `hidden`/`block` responsive toggle (DataSurface cards+table). No JS-conditional double-render of heavy components. |
| Large lists | Paginate at 50. Virtualize only if >200 visible rows (TanStack Virtual). |
| Charts | Lazy-load via `next/dynamic`. Min-height: 160px mobile, 200px desktop. |
| Images | `loading="lazy"` + thumbnail URLs. No full-res in grids. |

---

## 9. When NOT to Use a Primitive

| Scenario | Do NOT Use |
|---|---|
| Simple centered form | DataSurface (use plain `<form>` with StickyActionBar) |
| Media grid (photos) | DataSurface (use responsive CSS grid directly) |
| KPI cards only | DataSurface (use grid directly) |
| Detail page (not list+detail) | SplitViewLayout (use regular page) |
| Static content page | PageContainer only (no DataSurface, no FilterDrawer) |

---

## 10. Rollout Rules

1. Primitives deploy first. No page depends on unreleased primitive.
2. Low-risk DataQueue pages migrate before ListDetail (stateful).
3. SplitView pages deploy last — highest state complexity.
4. Every migrated page must pass: `npm run lint`, `npx tsc --noEmit`, `npx vitest run`.
5. No horizontal scroll at 375px — testable invariant per page.

---

## 11. Safe Area, Viewport Units, and Stacking

### Safe-area policy

| Surface | Top | Bottom |
|---------|-----|--------|
| App layouts (root) | `pt-[var(--sai-top)]` on TopBar | Managed by BottomNav |
| Sticky action bars | N/A | `bottom-[calc(var(--bottom-nav-h)+var(--sai-bottom))]` |
| Bottom sheets/drawers | N/A | `pb-[calc(1rem+var(--sai-bottom))]` on scrollable content |
| Full-height overlays | Respect top inset if content reaches top | Respect bottom inset |

### Viewport-unit rules

| Unit | Use | Prohibited |
|------|-----|-----------|
| `svh` | Stable overlays, sheets, pickers — must not resize with browser chrome/keyboard | — |
| `dvh` | Full-height app containers — must adapt to dynamic viewport | — |
| `vh` | — | **Prohibited** on mobile overlays and panels |

### Stacking order

| z-index | Layer | Examples |
|---------|-------|---------|
| 10 | Data toolbar, sticky headers | DataSurface toolbar, page section headers |
| 20 | Sticky action bar | StickyActionBar (mobile fixed CTA) |
| 40 | App chrome | TopBar, ClientMobileHeader (flag-gated), ScrollToTopButton |
| 50 | Navigation + overlays | BottomNav, Sheet, Drawer, Dialog |

**Rule**: No component may exceed z-50 except portal-based overlays. Sticky elements within scrollable regions use z-10.
